from datetime import date
from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_client_ip, require_roles
from app.core.redis_client import cache
from app.core.security import hash_password
from app.models.bookings import Booking
from app.models.catalog import Crop, ProcurementSeason, SlotSchedule
from app.models.centres import CentreStaffAssignment, ProcurementCentre
from app.models.operations import AuditLog, NotificationTemplate, SystemSetting
from app.models.users import FarmerProfile, User
from app.schemas.admin import (
    AdminCentreCreateRequest,
    AdminCentreUpdateRequest,
    AdminUserCreateRequest,
    AdminUserUpdateRequest,
    AuditLogOut,
    CropCreateRequest,
    CropUpdateRequest,
    SeasonCreateRequest,
    SettingUpdateRequest,
    SlotCreateRequest,
    SlotUpdateRequest,
    StaffAssignmentRequest,
    TemplateUpdateRequest,
)
from app.schemas.auth import UserOut
from app.schemas.centre import CentreOut, CropOut, SeasonOut
from app.services.audit_service import log_audit
from app.services.booking_service import ACTIVE_BOOKING_STATUSES
from app.api.v1.auth import serialize_user

router = APIRouter(prefix="/admin", tags=["Super Admin Portal"])


@router.get("/dashboard")
def admin_dashboard(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    db_ok = True
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False

    return {
        "total_users": db.query(User).count(),
        "farmer_accounts": db.query(User).filter(User.role == "farmer").count(),
        "staff_accounts": db.query(User).filter(User.role == "staff").count(),
        "officer_accounts": db.query(User).filter(User.role == "officer").count(),
        "admin_accounts": db.query(User).filter(User.role == "admin").count(),
        "procurement_centres": db.query(ProcurementCentre).count(),
        "active_bookings": db.query(Booking)
        .filter(Booking.status.in_(ACTIVE_BOOKING_STATUSES))
        .count(),
        "system_health": {
            "database": "healthy" if db_ok else "error",
            "database_engine": "SQLite (Dev Fallback)" if settings.is_sqlite else "PostgreSQL",
            "cache_backend": "Redis" if cache.using_redis else "In-Memory Fallback",
            "environment": settings.APP_ENV,
        },
    }


@router.get("/users", response_model=List[UserOut])
def list_users(
    role: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    q = db.query(User)
    if role:
        q = q.filter(User.role == role.lower())
    if search:
        like = f"%{search.strip()}%"
        q = q.filter(
            (User.full_name.ilike(like))
            | (User.mobile_number.ilike(like))
            | (User.district.ilike(like))
        )
    users = q.order_by(User.id.asc()).all()
    return [serialize_user(db, u) for u in users]


@router.post("/users", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: AdminUserCreateRequest,
    request: Request,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    digits = "".join(ch for ch in payload.mobile_number if ch.isdigit())[-10:]
    if db.query(User).filter(User.mobile_number == digits).first():
        raise HTTPException(status_code=409, detail="Mobile number already exists.")
    if payload.email:
        clean_email = payload.email.strip().lower()
        if db.query(User).filter(User.email == clean_email).first():
            raise HTTPException(status_code=409, detail="Email already exists.")
    else:
        clean_email = None

    user = User(
        full_name=payload.full_name.strip(),
        mobile_number=digits,
        email=clean_email,
        password_hash=hash_password(payload.password),
        role=payload.role,
        state=payload.state.strip(),
        district=payload.district.strip(),
        village=payload.village.strip(),
        is_active=True,
    )
    db.add(user)
    db.flush()

    if payload.role == "farmer":
        db.add(
            FarmerProfile(
                user_id=user.id,
                farmer_code=f"KS-FRM-{uuid.uuid4().hex[:6].upper()}",
                kyc_verification_status="PENDING_AUTHORIZED_API",
            )
        )
    elif payload.role == "staff" and payload.assigned_centre_id:
        db.add(
            CentreStaffAssignment(
                user_id=user.id,
                centre_id=payload.assigned_centre_id,
                designation="Centre Staff Operator",
                is_primary=True,
            )
        )

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="ADMIN_USER_CREATED",
        entity_type="user",
        entity_id=str(user.id),
        details={"role": user.role, "district": user.district},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(user)
    return serialize_user(db, user)


@router.patch("/users/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    payload: AdminUserUpdateRequest,
    request: Request,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.role is not None:
        user.role = payload.role
    if payload.state is not None:
        user.state = payload.state
    if payload.district is not None:
        user.district = payload.district
    if payload.village is not None:
        user.village = payload.village
    if payload.is_active is not None:
        user.is_active = payload.is_active

    if payload.assigned_centre_id is not None:
        existing = (
            db.query(CentreStaffAssignment)
            .filter(
                CentreStaffAssignment.user_id == user.id,
                CentreStaffAssignment.centre_id == payload.assigned_centre_id,
            )
            .first()
        )
        if existing:
            existing.is_active = True
            existing.is_primary = True
        else:
            db.add(
                CentreStaffAssignment(
                    user_id=user.id,
                    centre_id=payload.assigned_centre_id,
                    is_primary=True,
                )
            )

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="ADMIN_USER_UPDATED",
        entity_type="user",
        entity_id=str(user.id),
        details={"role": user.role, "is_active": user.is_active},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(user)
    return serialize_user(db, user)


@router.get("/centres", response_model=List[CentreOut])
def admin_list_centres(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return db.query(ProcurementCentre).order_by(ProcurementCentre.id.asc()).all()


@router.post("/centres", response_model=CentreOut, status_code=status.HTTP_201_CREATED)
def admin_create_centre(
    payload: AdminCentreCreateRequest,
    request: Request,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    if db.query(ProcurementCentre).filter(ProcurementCentre.code == payload.code).first():
        raise HTTPException(status_code=409, detail="Centre code already exists.")
    centre = ProcurementCentre(**payload.model_dump())
    db.add(centre)
    db.flush()
    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="ADMIN_CENTRE_CREATED",
        entity_type="procurement_centre",
        entity_id=str(centre.id),
        centre_id=centre.id,
        details={"code": centre.code, "name": centre.name},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(centre)
    return centre


@router.patch("/centres/{centre_id}", response_model=CentreOut)
def admin_update_centre(
    centre_id: int,
    payload: AdminCentreUpdateRequest,
    request: Request,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    centre = db.query(ProcurementCentre).filter(ProcurementCentre.id == centre_id).first()
    if not centre:
        raise HTTPException(status_code=404, detail="Centre not found.")
    for k, v in payload.model_dump(exclude_none=True).items():
        setattr(centre, k, v)
    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="ADMIN_CENTRE_UPDATED",
        entity_type="procurement_centre",
        entity_id=str(centre.id),
        centre_id=centre.id,
        details=payload.model_dump(exclude_none=True),
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(centre)
    return centre


@router.post("/staff-assignments")
def assign_staff_to_centre(
    payload: StaffAssignmentRequest,
    request: Request,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == payload.user_id).first()
    if not user or user.role != "staff":
        raise HTTPException(status_code=400, detail="Target user must exist with 'staff' role.")
    centre = db.query(ProcurementCentre).filter(ProcurementCentre.id == payload.centre_id).first()
    if not centre:
        raise HTTPException(status_code=404, detail="Procurement centre not found.")

    assignment = (
        db.query(CentreStaffAssignment)
        .filter(
            CentreStaffAssignment.user_id == payload.user_id,
            CentreStaffAssignment.centre_id == payload.centre_id,
        )
        .first()
    )
    if assignment:
        assignment.is_active = True
        assignment.is_primary = payload.is_primary
        assignment.designation = payload.designation
    else:
        assignment = CentreStaffAssignment(**payload.model_dump())
        db.add(assignment)

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="STAFF_ASSIGNED_TO_CENTRE",
        entity_type="centre_staff_assignment",
        entity_id=f"{payload.user_id}:{payload.centre_id}",
        centre_id=payload.centre_id,
        ip_address=get_client_ip(request),
    )
    db.commit()
    return {"message": f"Assigned {user.full_name} to {centre.name}."}


@router.get("/crops", response_model=List[CropOut])
def admin_list_crops(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return db.query(Crop).order_by(Crop.id.asc()).all()


@router.post("/crops", response_model=CropOut, status_code=201)
def admin_create_crop(
    payload: CropCreateRequest,
    request: Request,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    if db.query(Crop).filter(Crop.code == payload.code.upper()).first():
        raise HTTPException(status_code=409, detail="Crop code already exists.")
    crop = Crop(**payload.model_dump())
    crop.code = crop.code.upper()
    db.add(crop)
    db.flush()
    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="ADMIN_CROP_CREATED",
        entity_type="crop",
        entity_id=crop.code,
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(crop)
    return crop


@router.patch("/crops/{crop_id}", response_model=CropOut)
def admin_update_crop(
    crop_id: int,
    payload: CropUpdateRequest,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == crop_id).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found.")
    for k, v in payload.model_dump(exclude_none=True).items():
        setattr(crop, k, v)
    db.commit()
    db.refresh(crop)
    return crop


@router.get("/seasons", response_model=List[SeasonOut])
def admin_list_seasons(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return db.query(ProcurementSeason).order_by(ProcurementSeason.start_date.desc()).all()


@router.post("/seasons", response_model=SeasonOut, status_code=201)
def admin_create_season(
    payload: SeasonCreateRequest,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    season = ProcurementSeason(**payload.model_dump())
    db.add(season)
    db.commit()
    db.refresh(season)
    return season


@router.get("/slots")
def admin_list_slots(
    centre_id: Optional[int] = Query(default=None),
    slot_date: Optional[date] = Query(default=None),
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    q = db.query(SlotSchedule)
    if centre_id:
        q = q.filter(SlotSchedule.centre_id == centre_id)
    if slot_date:
        q = q.filter(SlotSchedule.slot_date == slot_date)
    slots = q.order_by(SlotSchedule.slot_date.asc(), SlotSchedule.start_time.asc()).limit(100).all()
    return [
        {
            "id": s.id,
            "centre_id": s.centre_id,
            "centre_name": s.centre.name,
            "slot_date": s.slot_date,
            "start_time": s.start_time,
            "end_time": s.end_time,
            "slot_label": s.slot_label,
            "max_capacity": s.max_capacity,
            "booked_count": s.booked_count,
            "max_quantity_quintals": s.max_quantity_quintals,
            "booked_quantity_quintals": s.booked_quantity_quintals,
            "is_active": s.is_active,
        }
        for s in slots
    ]


@router.post("/slots", status_code=201)
def admin_create_slot(
    payload: SlotCreateRequest,
    request: Request,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    dup = (
        db.query(SlotSchedule)
        .filter(
            SlotSchedule.centre_id == payload.centre_id,
            SlotSchedule.slot_date == payload.slot_date,
            SlotSchedule.start_time == payload.start_time,
        )
        .first()
    )
    if dup:
        raise HTTPException(status_code=409, detail="Slot already exists for that centre, date, and start time.")
    slot = SlotSchedule(**payload.model_dump())
    db.add(slot)
    db.flush()
    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="ADMIN_SLOT_CREATED",
        entity_type="slot_schedule",
        entity_id=str(slot.id),
        centre_id=slot.centre_id,
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(slot)
    return {"id": slot.id, "slot_date": slot.slot_date, "slot_label": slot.slot_label}


@router.patch("/slots/{slot_id}")
def admin_update_slot(
    slot_id: int,
    payload: SlotUpdateRequest,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    slot = db.query(SlotSchedule).filter(SlotSchedule.id == slot_id).first()
    if not slot:
        raise HTTPException(status_code=404, detail="Slot not found.")
    if payload.max_capacity is not None and payload.max_capacity < slot.booked_count:
        raise HTTPException(status_code=400, detail="Cannot reduce capacity below current booked count.")
    for k, v in payload.model_dump(exclude_none=True).items():
        setattr(slot, k, v)
    db.commit()
    return {"id": slot.id, "max_capacity": slot.max_capacity, "is_active": slot.is_active}


@router.get("/templates")
def admin_list_templates(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return db.query(NotificationTemplate).order_by(NotificationTemplate.id.asc()).all()


@router.put("/templates/{template_id}")
def admin_update_template(
    template_id: int,
    payload: TemplateUpdateRequest,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    tmpl = db.query(NotificationTemplate).filter(NotificationTemplate.id == template_id).first()
    if not tmpl:
        raise HTTPException(status_code=404, detail="Template not found.")
    for k, v in payload.model_dump().items():
        setattr(tmpl, k, v)
    db.commit()
    db.refresh(tmpl)
    return tmpl


@router.get("/settings")
def admin_list_settings(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return db.query(SystemSetting).order_by(SystemSetting.key.asc()).all()


@router.put("/settings")
def admin_upsert_setting(
    payload: SettingUpdateRequest,
    request: Request,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    setting = db.query(SystemSetting).filter(SystemSetting.key == payload.key).first()
    if setting:
        setting.value = payload.value
        if payload.description is not None:
            setting.description = payload.description
        setting.updated_by = current_user.id
    else:
        setting = SystemSetting(
            key=payload.key,
            value=payload.value,
            description=payload.description,
            updated_by=current_user.id,
        )
        db.add(setting)
    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="ADMIN_SETTING_UPDATED",
        entity_type="system_setting",
        entity_id=payload.key,
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(setting)
    return setting


@router.get("/audit-logs", response_model=List[AuditLogOut])
def admin_audit_logs(
    action: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    q = db.query(AuditLog)
    if action:
        q = q.filter(AuditLog.action.ilike(f"%{action.strip()}%"))
    logs = q.order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [
        AuditLogOut(
            id=l.id,
            actor_id=l.actor_id,
            actor_name=l.actor.full_name if l.actor else None,
            actor_role=l.actor_role,
            action=l.action,
            entity_type=l.entity_type,
            entity_id=l.entity_id,
            centre_id=l.centre_id,
            details_json=l.details_json,
            ip_address=l.ip_address,
            created_at=l.created_at,
        )
        for l in logs
    ]

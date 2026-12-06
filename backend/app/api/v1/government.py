import csv
import io
from datetime import date, timedelta
from typing import List, Optional

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_client_ip, require_roles
from app.integrations.gov_adapters import (
    get_adapter_configurations,
    run_government_sync,
)
from app.models.bookings import Booking, QueueEntry
from app.models.catalog import Crop
from app.models.centres import ProcurementCentre
from app.models.operations import GovernmentSyncLog
from app.models.procurement import PaymentRecord, ProcurementRecord
from app.models.users import User
from app.schemas.government import (
    GovSyncImportRequest,
    GovSyncLogOut,
    GovSyncTriggerRequest,
)
from app.services.audit_service import log_audit

router = APIRouter(prefix="/government", tags=["Government Officer Portal"])


@router.get("/dashboard")
def government_dashboard(
    current_user: User = Depends(require_roles("officer", "admin")),
    db: Session = Depends(get_db),
):
    total_farmers = db.query(User).filter(User.role == "farmer", User.is_active.is_(True)).count()
    centres = db.query(ProcurementCentre).filter(ProcurementCentre.is_active.is_(True)).all()
    total_bookings = db.query(Booking).count()

    proc_records = db.query(ProcurementRecord).all()
    total_qty = sum(r.accepted_quantity_quintals or 0.0 for r in proc_records)
    completed_count = sum(
        1
        for r in proc_records
        if r.current_stage in ("PROCUREMENT_COMPLETED", "PAYMENT_PROCESSING", "PAID")
    )

    payments = db.query(PaymentRecord).all()
    pending_payments_amount = sum(
        p.amount for p in payments if p.status in ("PENDING", "PROCESSING")
    )
    pending_payments_count = sum(
        1 for p in payments if p.status in ("PENDING", "PROCESSING")
    )

    status_breakdown = {
        "OPERATIONAL": sum(1 for c in centres if c.operational_status == "OPERATIONAL"),
        "DELAYED": sum(1 for c in centres if c.operational_status == "DELAYED"),
        "UNAVAILABLE": sum(1 for c in centres if c.operational_status == "UNAVAILABLE"),
    }

    district_map = {}
    for c in centres:
        district_map.setdefault(
            c.district,
            {"district": c.district, "centres": 0, "bookings": 0, "procured_quintals": 0.0},
        )
        district_map[c.district]["centres"] += 1

    for b in db.query(Booking).all():
        d_name = b.centre.district if b.centre else "Unknown"
        if d_name not in district_map:
            district_map[d_name] = {
                "district": d_name,
                "centres": 0,
                "bookings": 0,
                "procured_quintals": 0.0,
            }
        district_map[d_name]["bookings"] += 1
        if b.procurement_record and b.procurement_record.accepted_quantity_quintals:
            district_map[d_name]["procured_quintals"] = round(
                district_map[d_name]["procured_quintals"]
                + b.procurement_record.accepted_quantity_quintals,
                2,
            )

    return {
        "data_source_label": "LIVE_APPLICATION_DATABASE",
        "total_registered_farmers": total_farmers,
        "total_procurement_centres": len(centres),
        "total_bookings": total_bookings,
        "total_procurement_quantity_quintals": round(total_qty, 2),
        "total_completed_procurement": completed_count,
        "pending_payments_amount": round(pending_payments_amount, 2),
        "pending_payments_count": pending_payments_count,
        "centre_status_breakdown": status_breakdown,
        "district_stats": list(district_map.values()),
    }


@router.get("/farmers")
def list_farmers(
    search: Optional[str] = Query(default=None),
    district: Optional[str] = Query(default=None),
    state: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(require_roles("officer", "admin")),
    db: Session = Depends(get_db),
):
    q = db.query(User).filter(User.role == "farmer")
    if search:
        like = f"%{search.strip()}%"
        q = q.filter(
            or_(
                User.full_name.ilike(like),
                User.mobile_number.ilike(like),
                User.village.ilike(like),
            )
        )
    if district:
        q = q.filter(User.district.ilike(f"%{district.strip()}%"))
    if state:
        q = q.filter(User.state.ilike(f"%{state.strip()}%"))

    total = q.count()
    farmers = (
        q.order_by(User.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    items = []
    for f in farmers:
        bookings = db.query(Booking).filter(Booking.farmer_id == f.id).all()
        procured = sum(
            (b.procurement_record.accepted_quantity_quintals or 0.0)
            for b in bookings
            if b.procurement_record
        )
        items.append(
            {
                "id": f.id,
                "farmer_code": f.farmer_profile.farmer_code if f.farmer_profile else None,
                "full_name": f.full_name,
                "mobile_number": f.mobile_number,
                "state": f.state,
                "district": f.district,
                "village": f.village,
                "land_area_acres": f.farmer_profile.land_area_acres if f.farmer_profile else None,
                "primary_crops": f.farmer_profile.primary_crops if f.farmer_profile else None,
                "kyc_status": f.farmer_profile.kyc_verification_status if f.farmer_profile else "PENDING_AUTHORIZED_API",
                "total_bookings": len(bookings),
                "total_procured_quintals": round(procured, 2),
                "is_active": f.is_active,
                "created_at": f.created_at,
            }
        )

    return {"total": total, "page": page, "page_size": page_size, "items": items}


@router.get("/centres")
def monitor_centres(
    district: Optional[str] = Query(default=None),
    current_user: User = Depends(require_roles("officer", "admin")),
    db: Session = Depends(get_db),
):
    q = db.query(ProcurementCentre)
    if district:
        q = q.filter(ProcurementCentre.district.ilike(f"%{district.strip()}%"))
    centres = q.order_by(ProcurementCentre.district.asc()).all()
    today = date.today()
    items = []
    for c in centres:
        pending_queue = (
            db.query(QueueEntry)
            .filter(
                QueueEntry.centre_id == c.id,
                QueueEntry.queue_date == today,
                QueueEntry.status.in_(["WAITING", "CALLED", "SERVING"]),
            )
            .count()
        )
        today_bookings = (
            db.query(Booking)
            .filter(Booking.centre_id == c.id, Booking.booking_date == today)
            .count()
        )
        completed_today = (
            db.query(Booking)
            .filter(
                Booking.centre_id == c.id,
                Booking.booking_date == today,
                Booking.status.in_(["PROCUREMENT_COMPLETED", "PAYMENT_PROCESSING", "PAID"]),
            )
            .count()
        )
        items.append(
            {
                "id": c.id,
                "code": c.code,
                "name": c.name,
                "state": c.state,
                "district": c.district,
                "latitude": c.latitude,
                "longitude": c.longitude,
                "daily_capacity_slots": c.daily_capacity_slots,
                "daily_capacity_quintals": c.daily_capacity_quintals,
                "operational_status": c.operational_status,
                "equipment_status": c.equipment_status,
                "staff_available_count": c.staff_available_count,
                "pending_queue_count": pending_queue,
                "today_bookings": today_bookings,
                "completed_today": completed_today,
                "operational_notes": c.operational_notes,
            }
        )
    return items


@router.get("/reports")
def get_procurement_reports(
    state: Optional[str] = Query(default=None),
    district: Optional[str] = Query(default=None),
    crop_id: Optional[int] = Query(default=None),
    date_from: Optional[date] = Query(default=None),
    date_to: Optional[date] = Query(default=None),
    export_format: Optional[str] = Query(default=None, alias="format"),
    current_user: User = Depends(require_roles("officer", "admin")),
    db: Session = Depends(get_db),
):
    q = db.query(Booking).join(Booking.centre).join(Booking.crop)
    if state:
        q = q.filter(ProcurementCentre.state.ilike(f"%{state.strip()}%"))
    if district:
        q = q.filter(ProcurementCentre.district.ilike(f"%{district.strip()}%"))
    if crop_id:
        q = q.filter(Booking.crop_id == crop_id)
    if date_from:
        q = q.filter(Booking.booking_date >= date_from)
    if date_to:
        q = q.filter(Booking.booking_date <= date_to)

    bookings = q.order_by(Booking.booking_date.desc(), Booking.id.desc()).all()

    rows = []
    total_qty = 0.0
    total_msp_amount = 0.0
    for b in bookings:
        pr = b.procurement_record
        qty = (pr.accepted_quantity_quintals if pr and pr.accepted_quantity_quintals else b.estimated_quantity_quintals)
        msp_val = pr.total_amount if pr and pr.total_amount else round(qty * b.crop.msp_per_quintal, 2)
        pay_status = pr.payment_record.status if pr and pr.payment_record else "PENDING"
        if b.status != "CANCELLED":
            total_qty += qty
            total_msp_amount += msp_val
        rows.append(
            {
                "booking_code": b.booking_code,
                "booking_date": b.booking_date.isoformat(),
                "state": b.centre.state,
                "district": b.centre.district,
                "centre_name": b.centre.name,
                "farmer_name": b.farmer.full_name,
                "crop_name": b.crop.name,
                "quantity_quintals": round(qty, 2),
                "msp_rate": b.crop.msp_per_quintal,
                "msp_amount": round(msp_val, 2),
                "procurement_stage": pr.current_stage if pr else b.status,
                "payment_status": pay_status,
            }
        )

    if export_format == "csv":
        output = io.StringIO()
        writer = csv.DictWriter(
            output,
            fieldnames=[
                "booking_code",
                "booking_date",
                "state",
                "district",
                "centre_name",
                "farmer_name",
                "crop_name",
                "quantity_quintals",
                "msp_rate",
                "msp_amount",
                "procurement_stage",
                "payment_status",
            ],
        )
        writer.writeheader()
        writer.writerows(rows)
        output.seek(0)
        return StreamingResponse(
            iter([output.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=kisanslot_procurement_report.csv"},
        )

    return {
        "total_records": len(rows),
        "total_quantity_quintals": round(total_qty, 2),
        "total_msp_amount": round(total_msp_amount, 2),
        "rows": rows,
    }


@router.get("/analytics")
def get_government_analytics(
    current_user: User = Depends(require_roles("officer", "admin")),
    db: Session = Depends(get_db),
):
    bookings = db.query(Booking).all()
    centres = db.query(ProcurementCentre).all()
    payments = db.query(PaymentRecord).all()
    queue_entries = db.query(QueueEntry).all()

    # Crop distribution
    crop_totals = {}
    for b in bookings:
        if b.status == "CANCELLED":
            continue
        c_name = b.crop.name
        qty = (
            b.procurement_record.accepted_quantity_quintals
            if b.procurement_record and b.procurement_record.accepted_quantity_quintals
            else b.estimated_quantity_quintals
        )
        crop_totals[c_name] = round(crop_totals.get(c_name, 0.0) + qty, 2)

    # Trend by date (last 7 days + next 3 days)
    date_map = {}
    for b in bookings:
        d_key = b.booking_date.isoformat()
        date_map.setdefault(d_key, {"date": d_key, "bookings": 0, "completed": 0, "quantity": 0.0})
        date_map[d_key]["bookings"] += 1
        if b.status in ("PROCUREMENT_COMPLETED", "PAYMENT_PROCESSING", "PAID"):
            date_map[d_key]["completed"] += 1
        if b.status != "CANCELLED":
            qty = (
                b.procurement_record.accepted_quantity_quintals
                if b.procurement_record and b.procurement_record.accepted_quantity_quintals
                else b.estimated_quantity_quintals
            )
            date_map[d_key]["quantity"] = round(date_map[d_key]["quantity"] + qty, 2)

    # Centre performance
    centre_perf = []
    for c in centres:
        c_bookings = [b for b in bookings if b.centre_id == c.id and b.status != "CANCELLED"]
        c_completed = [
            b
            for b in c_bookings
            if b.status in ("PROCUREMENT_COMPLETED", "PAYMENT_PROCESSING", "PAID")
        ]
        c_queue = [q for q in queue_entries if q.centre_id == c.id]
        avg_wait = (
            round(sum(q.estimated_wait_minutes for q in c_queue) / len(c_queue), 1)
            if c_queue
            else 0.0
        )
        centre_perf.append(
            {
                "centre": c.name,
                "district": c.district,
                "bookings": len(c_bookings),
                "completed": len(c_completed),
                "avg_wait_minutes": avg_wait,
                "completion_rate_pct": round((len(c_completed) / len(c_bookings) * 100), 1)
                if c_bookings
                else 0.0,
            }
        )

    non_cancelled = [b for b in bookings if b.status != "CANCELLED"]
    completed_all = [
        b
        for b in non_cancelled
        if b.status in ("PROCUREMENT_COMPLETED", "PAYMENT_PROCESSING", "PAID")
    ]
    avg_wait_overall = (
        round(sum(q.estimated_wait_minutes for q in queue_entries) / len(queue_entries), 1)
        if queue_entries
        else 0.0
    )

    payment_summary = {
        "PAID": round(sum(p.amount for p in payments if p.status == "PAID"), 2),
        "PROCESSING": round(sum(p.amount for p in payments if p.status == "PROCESSING"), 2),
        "PENDING": round(sum(p.amount for p in payments if p.status == "PENDING"), 2),
    }

    return {
        "procurement_trends": sorted(date_map.values(), key=lambda x: x["date"]),
        "crop_distribution": [{"crop": k, "quantity": v} for k, v in crop_totals.items()],
        "centre_performance": centre_perf,
        "kpis": {
            "booking_completion_rate_pct": round(
                (len(completed_all) / len(non_cancelled) * 100), 1
            )
            if non_cancelled
            else 0.0,
            "avg_queue_wait_minutes": avg_wait_overall,
            "total_farmers": db.query(User).filter(User.role == "farmer").count(),
            "payment_summary": payment_summary,
        },
    }


@router.get("/sync")
def get_government_sync_status(
    current_user: User = Depends(require_roles("officer", "admin")),
    db: Session = Depends(get_db),
):
    logs = (
        db.query(GovernmentSyncLog)
        .order_by(GovernmentSyncLog.synced_at.desc())
        .limit(25)
        .all()
    )
    return {
        "integration_notice": (
            "Government portals are integrated via configurable adapter interfaces. "
            "In this demonstration environment, clearly labelled sample datasets and mock adapters "
            "are used without scraping or impersonating live government APIs."
        ),
        "adapters": get_adapter_configurations(),
        "sync_history": [GovSyncLogOut.model_validate(l) for l in logs],
    }


@router.post("/sync", response_model=GovSyncLogOut)
def trigger_government_sync(
    payload: GovSyncTriggerRequest,
    request: Request,
    current_user: User = Depends(require_roles("officer", "admin")),
    db: Session = Depends(get_db),
):
    log_entry = run_government_sync(
        db,
        source_portal=payload.source_portal,
        triggered_by=current_user.id,
        district_filter=payload.district_filter,
    )
    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="GOV_PORTAL_SYNC_TRIGGERED",
        entity_type="government_sync",
        entity_id=payload.source_portal,
        details={"records_imported": log_entry.records_imported, "status": log_entry.status},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(log_entry)
    return GovSyncLogOut.model_validate(log_entry)


@router.post("/sync/import", response_model=GovSyncLogOut)
def import_government_dataset(
    payload: GovSyncImportRequest,
    request: Request,
    current_user: User = Depends(require_roles("officer", "admin")),
    db: Session = Depends(get_db),
):
    log_entry = run_government_sync(
        db,
        source_portal=payload.source_portal,
        triggered_by=current_user.id,
        custom_records=payload.records,
    )
    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="GOV_DATASET_IMPORTED",
        entity_type="government_sync",
        entity_id=payload.source_portal,
        details={"records_imported": log_entry.records_imported, "errors": log_entry.error_count},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(log_entry)
    return GovSyncLogOut.model_validate(log_entry)

from datetime import date
from typing import List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_client_ip, require_roles
from app.models.bookings import Booking, QueueEntry
from app.models.operations import Notification
from app.models.procurement import PROCUREMENT_STAGES, PaymentRecord, ProcurementRecord
from app.models.users import User
from app.schemas.auth import ProfileUpdateRequest, UserOut
from app.schemas.booking import (
    BookingCreateRequest,
    BookingOut,
    BookingUpdateRequest,
    DigitalTokenOut,
    FarmerDashboardOut,
    NotificationOut,
    PaymentOut,
    ProcurementTimelineOut,
    QualityCheckOut,
)
from app.services.booking_service import (
    ACTIVE_BOOKING_STATUSES,
    cancel_or_reschedule_booking,
    create_atomic_booking,
)
from app.services.readiness_service import evaluate_centre_readiness
from app.websockets.socket_manager import emit_queue_update
from app.api.v1.auth import serialize_user, update_me

router = APIRouter(prefix="/farmer", tags=["Farmer Portal"])


def _serialize_booking(db: Session, booking: Booking) -> BookingOut:
    queue_pos = None
    wait_min = None
    serving_token = None
    if booking.queue_entry:
        q_entries = (
            db.query(QueueEntry)
            .filter(
                QueueEntry.centre_id == booking.centre_id,
                QueueEntry.queue_date == booking.booking_date,
            )
            .order_by(QueueEntry.token_sequence.asc())
            .all()
        )
        serving = next((e for e in q_entries if e.status in ("SERVING", "CALLED")), None)
        serving_token = serving.token_number if serving else None
        waiting = [e for e in q_entries if e.status in ("WAITING", "CALLED")]
        for idx, item in enumerate(waiting, start=1):
            if item.id == booking.queue_entry.id:
                queue_pos = idx
                wait_min = idx * 12
                break
        if wait_min is None:
            wait_min = booking.queue_entry.estimated_wait_minutes

    readiness = evaluate_centre_readiness(db, booking.centre, booking.booking_date)
    return BookingOut(
        id=booking.id,
        booking_code=booking.booking_code,
        farmer_id=booking.farmer_id,
        farmer_name=booking.farmer.full_name,
        centre_id=booking.centre_id,
        centre_name=booking.centre.name,
        centre_district=booking.centre.district,
        crop_id=booking.crop_id,
        crop_name=booking.crop.name,
        crop_name_hi=booking.crop.name_hi,
        slot_id=booking.slot_id,
        slot_label=booking.slot.slot_label,
        start_time=booking.slot.start_time,
        end_time=booking.slot.end_time,
        booking_date=booking.booking_date,
        estimated_quantity_quintals=booking.estimated_quantity_quintals,
        status=booking.status,
        notes=booking.notes,
        cancellation_reason=booking.cancellation_reason,
        created_at=booking.created_at,
        digital_token=DigitalTokenOut.model_validate(booking.digital_token)
        if booking.digital_token
        else None,
        queue_position=queue_pos,
        estimated_wait_minutes=wait_min,
        current_serving_token=serving_token,
        readiness_recommendation=readiness["recommendation"],
    )


@router.get("/dashboard", response_model=FarmerDashboardOut)
def farmer_dashboard(
    current_user: User = Depends(require_roles("farmer")),
    db: Session = Depends(get_db),
):
    bookings = (
        db.query(Booking)
        .filter(Booking.farmer_id == current_user.id)
        .order_by(Booking.booking_date.desc(), Booking.id.desc())
        .all()
    )
    upcoming = next(
        (
            b
            for b in reversed(bookings)
            if b.status in ACTIVE_BOOKING_STATUSES and b.booking_date >= date.today()
        ),
        None,
    )
    if not upcoming:
        upcoming = next((b for b in bookings if b.status in ACTIVE_BOOKING_STATUSES), None)

    upcoming_out = _serialize_booking(db, upcoming) if upcoming else None

    proc_records = (
        db.query(ProcurementRecord)
        .filter(ProcurementRecord.farmer_id == current_user.id)
        .all()
    )
    total_procured = sum(r.accepted_quantity_quintals or 0.0 for r in proc_records)

    payments = (
        db.query(PaymentRecord)
        .filter(PaymentRecord.farmer_id == current_user.id)
        .all()
    )
    total_paid = sum(p.amount for p in payments if p.status == "PAID")
    pending_paid = sum(p.amount for p in payments if p.status in ("PENDING", "PROCESSING"))

    notifs = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(10)
        .all()
    )
    unread_count = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id, Notification.is_read.is_(False))
        .count()
    )

    readiness_status = None
    if upcoming:
        readiness_status = evaluate_centre_readiness(db, upcoming.centre, upcoming.booking_date)

    return FarmerDashboardOut(
        farmer=serialize_user(db, current_user).model_dump(),
        total_bookings=len(bookings),
        upcoming_booking=upcoming_out,
        active_token=upcoming_out.digital_token if upcoming_out else None,
        queue_position=upcoming_out.queue_position if upcoming_out else None,
        current_serving_token=upcoming_out.current_serving_token if upcoming_out else None,
        estimated_wait_minutes=upcoming_out.estimated_wait_minutes if upcoming_out else None,
        readiness_status=readiness_status,
        total_procured_quintals=round(total_procured, 2),
        total_paid_amount=round(total_paid, 2),
        pending_payment_amount=round(pending_paid, 2),
        unread_notifications=unread_count,
        recent_notifications=[NotificationOut.model_validate(n) for n in notifs],
    )


@router.get("/profile", response_model=UserOut)
def get_farmer_profile(
    current_user: User = Depends(require_roles("farmer")),
    db: Session = Depends(get_db),
):
    return serialize_user(db, current_user)


@router.patch("/profile", response_model=UserOut)
def patch_farmer_profile(
    payload: ProfileUpdateRequest,
    request: Request,
    current_user: User = Depends(require_roles("farmer")),
    db: Session = Depends(get_db),
):
    return update_me(payload=payload, request=request, current_user=current_user, db=db)


@router.get("/bookings", response_model=List[BookingOut])
def list_farmer_bookings(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    current_user: User = Depends(require_roles("farmer")),
    db: Session = Depends(get_db),
):
    q = db.query(Booking).filter(Booking.farmer_id == current_user.id)
    if status_filter:
        q = q.filter(Booking.status == status_filter.upper())
    bookings = q.order_by(Booking.booking_date.desc(), Booking.id.desc()).all()
    return [_serialize_booking(db, b) for b in bookings]


@router.post("/bookings", response_model=BookingOut, status_code=status.HTTP_201_CREATED)
def create_farmer_booking(
    payload: BookingCreateRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_roles("farmer")),
    db: Session = Depends(get_db),
):
    booking = create_atomic_booking(
        db,
        farmer=current_user,
        centre_id=payload.centre_id,
        crop_id=payload.crop_id,
        slot_id=payload.slot_id,
        estimated_quantity_quintals=payload.estimated_quantity_quintals,
        notes=payload.notes,
        ip_address=get_client_ip(request),
    )
    background_tasks.add_task(
        emit_queue_update,
        booking.centre_id,
        {
            "centre_id": booking.centre_id,
            "event": "NEW_BOOKING",
            "booking_code": booking.booking_code,
        },
    )
    return _serialize_booking(db, booking)


@router.patch("/bookings/{booking_id}", response_model=BookingOut)
def update_farmer_booking(
    booking_id: int,
    payload: BookingUpdateRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_roles("farmer")),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")
    updated = cancel_or_reschedule_booking(
        db,
        booking=booking,
        farmer=current_user,
        action=payload.action,
        new_slot_id=payload.new_slot_id,
        reason=payload.reason,
        ip_address=get_client_ip(request),
    )
    background_tasks.add_task(
        emit_queue_update,
        updated.centre_id,
        {
            "centre_id": updated.centre_id,
            "event": f"BOOKING_{payload.action.upper()}",
            "booking_code": updated.booking_code,
        },
    )
    return _serialize_booking(db, updated)


@router.get("/procurement-history", response_model=List[ProcurementTimelineOut])
def get_procurement_history(
    current_user: User = Depends(require_roles("farmer")),
    db: Session = Depends(get_db),
):
    records = (
        db.query(ProcurementRecord)
        .filter(ProcurementRecord.farmer_id == current_user.id)
        .order_by(ProcurementRecord.created_at.desc())
        .all()
    )
    results: List[ProcurementTimelineOut] = []
    for r in records:
        pay_out = None
        if r.payment_record:
            pay_out = PaymentOut(
                id=r.payment_record.id,
                procurement_record_id=r.id,
                crop_quantity_quintals=r.payment_record.crop_quantity_quintals,
                msp_reference_value=r.payment_record.msp_reference_value,
                amount=r.payment_record.amount,
                status=r.payment_record.status,
                payment_reference=r.payment_record.payment_reference,
                is_simulated=r.payment_record.is_simulated,
                transaction_date=r.payment_record.transaction_date,
                remarks=r.payment_record.remarks,
                crop_name=r.crop.name,
                centre_name=r.centre.name,
                booking_code=r.booking.booking_code,
            )
        results.append(
            ProcurementTimelineOut(
                id=r.id,
                booking_id=r.booking_id,
                booking_code=r.booking.booking_code,
                crop_name=r.crop.name,
                centre_name=r.centre.name,
                current_stage=r.current_stage,
                stages=PROCUREMENT_STAGES,
                gross_weight_quintals=r.gross_weight_quintals,
                tare_weight_quintals=r.tare_weight_quintals,
                net_weight_quintals=r.net_weight_quintals,
                accepted_quantity_quintals=r.accepted_quantity_quintals,
                msp_rate_per_quintal=r.msp_rate_per_quintal,
                total_amount=r.total_amount,
                weighbridge_slip_no=r.weighbridge_slip_no,
                operational_notes=r.operational_notes,
                arrived_at=r.arrived_at,
                weighed_at=r.weighed_at,
                quality_checked_at=r.quality_checked_at,
                completed_at=r.completed_at,
                quality_check=QualityCheckOut.model_validate(r.quality_check)
                if r.quality_check
                else None,
                payment_record=pay_out,
            )
        )
    return results


@router.get("/payments", response_model=List[PaymentOut])
def get_farmer_payments(
    current_user: User = Depends(require_roles("farmer")),
    db: Session = Depends(get_db),
):
    payments = (
        db.query(PaymentRecord)
        .filter(PaymentRecord.farmer_id == current_user.id)
        .order_by(PaymentRecord.created_at.desc())
        .all()
    )
    out = []
    for p in payments:
        pr = p.procurement_record
        out.append(
            PaymentOut(
                id=p.id,
                procurement_record_id=p.procurement_record_id,
                crop_quantity_quintals=p.crop_quantity_quintals,
                msp_reference_value=p.msp_reference_value,
                amount=p.amount,
                status=p.status,
                payment_reference=p.payment_reference,
                is_simulated=p.is_simulated,
                transaction_date=p.transaction_date,
                remarks=p.remarks,
                crop_name=pr.crop.name if pr and pr.crop else None,
                centre_name=pr.centre.name if pr and pr.centre else None,
                booking_code=pr.booking.booking_code if pr and pr.booking else None,
            )
        )
    return out


@router.get("/notifications", response_model=List[NotificationOut])
def get_farmer_notifications(
    current_user: User = Depends(require_roles("farmer")),
    db: Session = Depends(get_db),
):
    return (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(50)
        .all()
    )


@router.patch("/notifications/{notif_id}/read", response_model=NotificationOut)
def mark_notification_read(
    notif_id: int,
    current_user: User = Depends(require_roles("farmer")),
    db: Session = Depends(get_db),
):
    notif = (
        db.query(Notification)
        .filter(Notification.id == notif_id, Notification.user_id == current_user.id)
        .first()
    )
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found.")
    notif.is_read = True
    db.commit()
    db.refresh(notif)
    return notif

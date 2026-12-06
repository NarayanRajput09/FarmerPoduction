from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import json
from typing import Optional
import uuid

from fastapi import HTTPException, status
from sqlalchemy import func, text, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.bookings import Booking, DigitalToken, QueueEntry
from app.models.catalog import Crop, ProcurementSeason, SlotSchedule
from app.models.centres import ProcurementCentre
from app.models.procurement import ProcurementRecord
from app.models.users import User
from app.services.audit_service import log_audit
from app.services.notification_service import create_notification

ACTIVE_BOOKING_STATUSES = [
    "BOOKED",
    "ARRIVED",
    "WEIGHED",
    "QUALITY_CHECKED",
    "PROCUREMENT_COMPLETED",
    "PAYMENT_PROCESSING",
]


def _sign_qr_payload(payload_str: str) -> str:
    return hmac.new(
        settings.SECRET_KEY.encode("utf-8"),
        payload_str.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def generate_booking_code(slot_date_str: str) -> str:
    short = uuid.uuid4().hex[:6].upper()
    compact_date = slot_date_str.replace("-", "")
    return f"KSB-{compact_date}-{short}"


def create_atomic_booking(
    db: Session,
    *,
    farmer: User,
    centre_id: int,
    crop_id: int,
    slot_id: int,
    estimated_quantity_quintals: float,
    notes: Optional[str] = None,
    ip_address: Optional[str] = None,
) -> Booking:
    """
    Concurrency-safe atomic slot reservation:
    - Uses BEGIN IMMEDIATE on SQLite (avoiding read->write lock upgrade deadlocks)
      and row-level SELECT FOR UPDATE + conditional atomic UPDATE on PostgreSQL.
    - Prevents double booking of the same slot/centre/date/crop and prevents capacity overbooking.
    """
    farmer_id = farmer.id
    farmer_name = farmer.full_name

    # Close any prior read transaction before acquiring write lock on SQLite
    if settings.is_sqlite:
        if db.in_transaction():
            db.commit()
        db.execute(text("BEGIN IMMEDIATE"))

    try:
        centre = db.query(ProcurementCentre).filter(ProcurementCentre.id == centre_id).first()
        if not centre or not centre.is_active:
            raise HTTPException(status_code=404, detail="Procurement centre not found or inactive.")
        if centre.operational_status == "UNAVAILABLE":
            raise HTTPException(
                status_code=409,
                detail="Procurement centre is currently UNAVAILABLE. Please choose another centre or date.",
            )

        crop = db.query(Crop).filter(Crop.id == crop_id, Crop.is_active.is_(True)).first()
        if not crop:
            raise HTTPException(status_code=404, detail="Crop category not found or inactive.")

        slot_query = db.query(SlotSchedule).filter(
            SlotSchedule.id == slot_id,
            SlotSchedule.centre_id == centre_id,
        )
        if not settings.is_sqlite:
            slot_query = slot_query.with_for_update()
        slot = slot_query.first()

        if not slot or not slot.is_active:
            raise HTTPException(status_code=404, detail="Time slot not found or inactive.")

        # Prevent duplicate active booking by same farmer for same slot or same centre+date+crop
        existing = (
            db.query(Booking)
            .filter(
                Booking.farmer_id == farmer_id,
                Booking.centre_id == centre_id,
                Booking.booking_date == slot.slot_date,
                Booking.crop_id == crop_id,
                Booking.status.in_(ACTIVE_BOOKING_STATUSES),
            )
            .first()
        )
        if existing:
            raise HTTPException(
                status_code=409,
                detail=f"You already have an active booking ({existing.booking_code}) for this crop, centre, and date.",
            )

        # Atomic conditional increment guarding both slot count and quintal capacity
        upd = (
            update(SlotSchedule)
            .where(
                SlotSchedule.id == slot.id,
                SlotSchedule.is_active.is_(True),
                SlotSchedule.booked_count < SlotSchedule.max_capacity,
                (SlotSchedule.booked_quantity_quintals + estimated_quantity_quintals)
                <= SlotSchedule.max_quantity_quintals,
            )
            .values(
                booked_count=SlotSchedule.booked_count + 1,
                booked_quantity_quintals=SlotSchedule.booked_quantity_quintals
                + estimated_quantity_quintals,
            )
        )
        res = db.execute(upd)
        if res.rowcount != 1:
            raise HTTPException(
                status_code=409,
                detail="Slot capacity reached or insufficient quantity quota remaining. Please pick another slot.",
            )

        active_season = (
            db.query(ProcurementSeason)
            .filter(ProcurementSeason.is_active.is_(True))
            .order_by(ProcurementSeason.id.desc())
            .first()
        )

        booking_code = generate_booking_code(slot.slot_date.isoformat())
        booking = Booking(
            booking_code=booking_code,
            farmer_id=farmer_id,
            centre_id=centre.id,
            crop_id=crop.id,
            season_id=slot.season_id or (active_season.id if active_season else None),
            slot_id=slot.id,
            booking_date=slot.slot_date,
            estimated_quantity_quintals=estimated_quantity_quintals,
            status="BOOKED",
            notes=notes,
        )
        db.add(booking)
        db.flush()

        # Assign sequential token for this centre and date
        max_seq = (
            db.query(func.max(QueueEntry.token_sequence))
            .filter(
                QueueEntry.centre_id == centre.id,
                QueueEntry.queue_date == slot.slot_date,
            )
            .scalar()
            or 0
        )
        next_seq = max_seq + 1
        token_number = f"T-{next_seq:03d}"

        qr_data = {
            "booking_code": booking.booking_code,
            "token": token_number,
            "centre_code": centre.code,
            "date": slot.slot_date.isoformat(),
            "farmer_id": farmer_id,
        }
        qr_payload = json.dumps(qr_data, separators=(",", ":"))
        qr_sig = _sign_qr_payload(qr_payload)

        expires_at = datetime.combine(slot.slot_date, datetime.max.time()).replace(
            tzinfo=timezone.utc
        ) + timedelta(hours=4)

        digital_token = DigitalToken(
            booking_id=booking.id,
            token_number=token_number,
            token_sequence=next_seq,
            qr_payload=qr_payload,
            qr_signature=qr_sig,
            expires_at=expires_at,
            is_valid=True,
        )
        db.add(digital_token)

        waiting_ahead = (
            db.query(func.count(QueueEntry.id))
            .filter(
                QueueEntry.centre_id == centre.id,
                QueueEntry.queue_date == slot.slot_date,
                QueueEntry.status.in_(["WAITING", "CALLED"]),
            )
            .scalar()
            or 0
        )
        queue_entry = QueueEntry(
            booking_id=booking.id,
            centre_id=centre.id,
            queue_date=slot.slot_date,
            token_number=token_number,
            token_sequence=next_seq,
            status="WAITING",
            estimated_wait_minutes=waiting_ahead * 12,
        )
        db.add(queue_entry)

        procurement = ProcurementRecord(
            booking_id=booking.id,
            farmer_id=farmer_id,
            centre_id=centre.id,
            crop_id=crop.id,
            current_stage="BOOKED",
            msp_rate_per_quintal=crop.msp_per_quintal,
        )
        db.add(procurement)

        create_notification(
            db,
            user_id=farmer_id,
            title=f"Slot Confirmed: {token_number}",
            title_hi=f"स्लॉट की पुष्टि: {token_number}",
            message=(
                f"Your procurement slot {booking.booking_code} at {centre.name} on "
                f"{slot.slot_date.isoformat()} ({slot.start_time}-{slot.end_time}) is confirmed."
            ),
            message_hi=(
                f"{centre.name_hi} पर {slot.slot_date.isoformat()} ({slot.start_time}-{slot.end_time}) "
                f"के लिए आपकी बुकिंग {booking.booking_code} और टोकन {token_number} कन्फर्म हो गया है।"
            ),
            category="BOOKING",
            channel="SMS_MOCK",
            metadata={"booking_code": booking.booking_code, "token_number": token_number},
        )

        log_audit(
            db,
            actor_id=farmer_id,
            actor_role=farmer.role,
            action="BOOKING_CREATED",
            entity_type="booking",
            entity_id=booking.booking_code,
            centre_id=centre.id,
            details={
                "farmer_name": farmer_name,
                "slot_id": slot.id,
                "token_number": token_number,
                "qty": estimated_quantity_quintals,
            },
            ip_address=ip_address,
        )

        db.commit()
        db.refresh(booking)
        return booking
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to reserve slot: {str(exc)}",
        )


def cancel_or_reschedule_booking(
    db: Session,
    *,
    booking: Booking,
    farmer: User,
    action: str,
    new_slot_id: Optional[int] = None,
    reason: Optional[str] = None,
    ip_address: Optional[str] = None,
) -> Booking:
    if booking.farmer_id != farmer.id:
        raise HTTPException(status_code=403, detail="Not authorized to modify this booking.")
    if booking.status != "BOOKED":
        raise HTTPException(
            status_code=409,
            detail=f"Booking in status '{booking.status}' cannot be cancelled or rescheduled.",
        )

    if settings.is_sqlite:
        if db.in_transaction():
            db.commit()
        db.execute(text("BEGIN IMMEDIATE"))

    try:
        booking = db.query(Booking).filter(Booking.id == booking.id).first()
        old_slot = db.query(SlotSchedule).filter(SlotSchedule.id == booking.slot_id).first()
        if old_slot:
            old_slot.booked_count = max(0, old_slot.booked_count - 1)
            old_slot.booked_quantity_quintals = max(
                0.0, round(old_slot.booked_quantity_quintals - booking.estimated_quantity_quintals, 2)
            )

        if action == "cancel":
            booking.status = "CANCELLED"
            booking.cancellation_reason = reason or "Cancelled by farmer"
            if booking.digital_token:
                booking.digital_token.is_valid = False
            if booking.queue_entry:
                booking.queue_entry.status = "SKIPPED"

            create_notification(
                db,
                user_id=farmer.id,
                title=f"Booking Cancelled: {booking.booking_code}",
                title_hi=f"बुकिंग रद्द: {booking.booking_code}",
                message=f"Booking {booking.booking_code} has been cancelled and your slot capacity was released.",
                message_hi=f"बुकिंग {booking.booking_code} रद्द कर दी गई है।",
                category="BOOKING",
            )
            log_audit(
                db,
                actor_id=farmer.id,
                actor_role=farmer.role,
                action="BOOKING_CANCELLED",
                entity_type="booking",
                entity_id=booking.booking_code,
                centre_id=booking.centre_id,
                details={"reason": booking.cancellation_reason},
                ip_address=ip_address,
            )
            db.commit()
            db.refresh(booking)
            return booking

        # Reschedule flow
        if not new_slot_id:
            raise HTTPException(status_code=400, detail="new_slot_id is required to reschedule.")
        new_slot = (
            db.query(SlotSchedule)
            .filter(SlotSchedule.id == new_slot_id, SlotSchedule.centre_id == booking.centre_id)
            .first()
        )
        if not new_slot or not new_slot.is_active:
            raise HTTPException(status_code=404, detail="Target slot not found or inactive.")

        upd = (
            update(SlotSchedule)
            .where(
                SlotSchedule.id == new_slot.id,
                SlotSchedule.is_active.is_(True),
                SlotSchedule.booked_count < SlotSchedule.max_capacity,
                (SlotSchedule.booked_quantity_quintals + booking.estimated_quantity_quintals)
                <= SlotSchedule.max_quantity_quintals,
            )
            .values(
                booked_count=SlotSchedule.booked_count + 1,
                booked_quantity_quintals=SlotSchedule.booked_quantity_quintals
                + booking.estimated_quantity_quintals,
            )
        )
        if db.execute(upd).rowcount != 1:
            raise HTTPException(status_code=409, detail="Target slot has insufficient capacity.")

        booking.slot_id = new_slot.id
        booking.booking_date = new_slot.slot_date
        booking.notes = reason or booking.notes

        if booking.queue_entry:
            booking.queue_entry.queue_date = new_slot.slot_date
            booking.queue_entry.status = "WAITING"

        if booking.digital_token:
            booking.digital_token.expires_at = datetime.combine(
                new_slot.slot_date, datetime.max.time()
            ).replace(tzinfo=timezone.utc) + timedelta(hours=4)

        create_notification(
            db,
            user_id=farmer.id,
            title=f"Booking Rescheduled: {booking.booking_code}",
            title_hi=f"बुकिंग पुनर्निर्धारित: {booking.booking_code}",
            message=f"Booking {booking.booking_code} moved to {new_slot.slot_date.isoformat()} ({new_slot.start_time}-{new_slot.end_time}).",
            message_hi=f"बुकिंग {booking.booking_code} को {new_slot.slot_date.isoformat()} ({new_slot.start_time}-{new_slot.end_time}) पर स्थानांतरित किया गया।",
            category="BOOKING",
        )
        log_audit(
            db,
            actor_id=farmer.id,
            actor_role=farmer.role,
            action="BOOKING_RESCHEDULED",
            entity_type="booking",
            entity_id=booking.booking_code,
            centre_id=booking.centre_id,
            details={"new_slot_id": new_slot.id, "new_date": new_slot.slot_date.isoformat()},
            ip_address=ip_address,
        )
        db.commit()
        db.refresh(booking)
        return booking
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Booking update failed: {str(exc)}")

from datetime import date, datetime, timezone
import json
from typing import List, Optional
import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_client_ip, get_staff_assigned_centre_id, require_roles
from app.models.bookings import Booking, DigitalToken, QueueEntry
from app.models.centres import ProcurementCentre
from app.models.procurement import PaymentRecord, ProcurementRecord, QualityCheck
from app.models.users import User
from app.schemas.staff import (
    ArrivalCheckInRequest,
    CentreStatusUpdateRequest,
    ProcurementUpdateRequest,
    QueueUpdateRequest,
    StaffBookingItemOut,
    StaffDashboardOut,
)
from app.services.audit_service import log_audit
from app.services.booking_service import _sign_qr_payload
from app.services.notification_service import create_notification
from app.websockets.socket_manager import (
    emit_centre_status,
    emit_queue_update,
    emit_user_notification,
)

router = APIRouter(prefix="/staff", tags=["Centre Staff Operations"])


def _serialize_staff_booking(b: Booking) -> StaffBookingItemOut:
    pr = b.procurement_record
    qe = b.queue_entry
    return StaffBookingItemOut(
        id=b.id,
        booking_code=b.booking_code,
        farmer_id=b.farmer_id,
        farmer_name=b.farmer.full_name,
        farmer_mobile=b.farmer.mobile_number,
        farmer_village=b.farmer.village,
        crop_name=b.crop.name,
        slot_label=b.slot.slot_label,
        start_time=b.slot.start_time,
        end_time=b.slot.end_time,
        booking_date=b.booking_date.isoformat(),
        estimated_quantity_quintals=b.estimated_quantity_quintals,
        status=b.status,
        token_number=b.digital_token.token_number if b.digital_token else None,
        queue_id=qe.id if qe else None,
        queue_status=qe.status if qe else None,
        procurement_id=pr.id if pr else None,
        current_stage=pr.current_stage if pr else None,
        net_weight_quintals=pr.net_weight_quintals if pr else None,
        total_amount=pr.total_amount if pr else None,
        payment_status=pr.payment_record.status if pr and pr.payment_record else None,
    )


@router.get("/dashboard", response_model=StaffDashboardOut)
def staff_dashboard(
    target_date: Optional[date] = Query(default=None),
    current_user: User = Depends(require_roles("staff", "admin")),
    db: Session = Depends(get_db),
):
    centre_id = get_staff_assigned_centre_id(db, current_user)
    centre = db.query(ProcurementCentre).filter(ProcurementCentre.id == centre_id).first()
    if not centre:
        raise HTTPException(status_code=404, detail="Assigned centre not found.")

    day = target_date or date.today()
    bookings = (
        db.query(Booking)
        .filter(
            Booking.centre_id == centre_id,
            Booking.booking_date == day,
            Booking.status != "CANCELLED",
        )
        .all()
    )
    arrived_statuses = {
        "ARRIVED",
        "WEIGHED",
        "QUALITY_CHECKED",
        "PROCUREMENT_COMPLETED",
        "PAYMENT_PROCESSING",
        "PAID",
    }
    completed_statuses = {"PROCUREMENT_COMPLETED", "PAYMENT_PROCESSING", "PAID"}

    queue_entries = (
        db.query(QueueEntry)
        .filter(QueueEntry.centre_id == centre_id, QueueEntry.queue_date == day)
        .order_by(QueueEntry.token_sequence.asc())
        .all()
    )
    serving = next((e for e in queue_entries if e.status in ("SERVING", "CALLED")), None)

    queue_list = []
    for e in queue_entries:
        queue_list.append(
            {
                "id": e.id,
                "booking_id": e.booking_id,
                "booking_code": e.booking.booking_code,
                "farmer_name": e.booking.farmer.full_name,
                "farmer_mobile": e.booking.farmer.mobile_number,
                "crop_name": e.booking.crop.name,
                "token_number": e.token_number,
                "token_sequence": e.token_sequence,
                "status": e.status,
                "estimated_wait_minutes": e.estimated_wait_minutes,
                "procurement_id": e.booking.procurement_record.id
                if e.booking.procurement_record
                else None,
                "current_stage": e.booking.procurement_record.current_stage
                if e.booking.procurement_record
                else e.booking.status,
            }
        )

    return StaffDashboardOut(
        centre={
            "id": centre.id,
            "code": centre.code,
            "name": centre.name,
            "name_hi": centre.name_hi,
            "district": centre.district,
            "daily_capacity_slots": centre.daily_capacity_slots,
            "daily_capacity_quintals": centre.daily_capacity_quintals,
            "operational_status": centre.operational_status,
            "equipment_status": centre.equipment_status,
            "staff_available_count": centre.staff_available_count,
            "operational_notes": centre.operational_notes,
        },
        todays_bookings_count=len(bookings),
        total_farmers_expected=len(bookings),
        farmers_arrived=sum(1 for b in bookings if b.status in arrived_statuses),
        pending_tokens=sum(1 for e in queue_entries if e.status in ("WAITING", "CALLED", "SERVING")),
        completed_procurement=sum(1 for b in bookings if b.status in completed_statuses),
        current_serving_token=serving.token_number if serving else None,
        queue=queue_list,
    )


@router.get("/bookings", response_model=List[StaffBookingItemOut])
def staff_bookings(
    search: Optional[str] = Query(default=None),
    target_date: Optional[date] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    current_user: User = Depends(require_roles("staff", "admin")),
    db: Session = Depends(get_db),
):
    centre_id = get_staff_assigned_centre_id(db, current_user)
    q = db.query(Booking).filter(Booking.centre_id == centre_id)
    if target_date:
        q = q.filter(Booking.booking_date == target_date)
    if status_filter:
        q = q.filter(Booking.status == status_filter.upper())
    if search:
        term = search.strip()
        like = f"%{term}%"
        q = (
            q.outerjoin(Booking.digital_token)
            .join(Booking.farmer)
            .filter(
                or_(
                    Booking.booking_code.ilike(like),
                    DigitalToken.token_number.ilike(like),
                    User.full_name.ilike(like),
                    User.mobile_number.ilike(like),
                )
            )
        )
    bookings = q.order_by(Booking.booking_date.desc(), Booking.id.desc()).limit(100).all()
    return [_serialize_staff_booking(b) for b in bookings]


@router.post("/arrivals", response_model=StaffBookingItemOut)
def mark_farmer_arrived(
    payload: ArrivalCheckInRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_roles("staff", "admin")),
    db: Session = Depends(get_db),
):
    centre_id = get_staff_assigned_centre_id(db, current_user)

    booking_code = payload.booking_code
    token_number = payload.token_number

    if payload.qr_payload:
        try:
            qr_obj = json.loads(payload.qr_payload)
            booking_code = qr_obj.get("booking_code") or booking_code
            token_number = qr_obj.get("token") or token_number
        except Exception:
            # Allow raw booking_code pasted into QR scanner field
            booking_code = payload.qr_payload.strip()

    if not booking_code and not token_number:
        raise HTTPException(
            status_code=400,
            detail="Provide booking_code, token_number, or qr_payload.",
        )

    q = db.query(Booking).filter(Booking.centre_id == centre_id)
    if booking_code:
        q = q.filter(Booking.booking_code == booking_code.strip())
    elif token_number:
        q = q.join(Booking.digital_token).filter(
            DigitalToken.token_number == token_number.strip().upper(),
            Booking.booking_date == date.today(),
        )

    booking = q.order_by(Booking.id.desc()).first()
    if not booking:
        raise HTTPException(
            status_code=404,
            detail="Booking not found for your assigned procurement centre.",
        )
    if booking.status == "CANCELLED":
        raise HTTPException(status_code=409, detail="Cancelled booking cannot be checked in.")

    # Verify QR signature if digital token exists and full QR payload was provided
    if payload.qr_payload and booking.digital_token and payload.qr_payload.startswith("{"):
        expected_sig = _sign_qr_payload(booking.digital_token.qr_payload)
        if booking.digital_token.qr_signature != expected_sig:
            raise HTTPException(status_code=400, detail="QR token signature mismatch.")

    now = datetime.now(timezone.utc)
    if booking.status == "BOOKED":
        booking.status = "ARRIVED"
    if payload.notes:
        booking.notes = payload.notes

    if booking.queue_entry:
        if booking.queue_entry.status == "WAITING":
            booking.queue_entry.status = "CALLED"
        booking.queue_entry.checked_in_at = booking.queue_entry.checked_in_at or now
        booking.queue_entry.called_at = booking.queue_entry.called_at or now

    if booking.procurement_record:
        pr = booking.procurement_record
        if pr.current_stage == "BOOKED":
            pr.current_stage = "ARRIVED"
        pr.staff_id = current_user.id
        pr.arrived_at = pr.arrived_at or now

    create_notification(
        db,
        user_id=booking.farmer_id,
        title=f"Checked In at Mandi ({booking.digital_token.token_number if booking.digital_token else booking.booking_code})",
        title_hi="मंडी में उपस्थिति दर्ज",
        message=f"You have been marked ARRIVED at {booking.centre.name}. Watch live queue for your weighbridge call.",
        message_hi=f"{booking.centre.name_hi} पर आपकी उपस्थिति (ARRIVED) दर्ज हो गई है।",
        category="QUEUE",
    )

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="FARMER_ARRIVAL_MARKED",
        entity_type="booking",
        entity_id=booking.booking_code,
        centre_id=centre_id,
        details={"token": booking.digital_token.token_number if booking.digital_token else None},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(booking)

    background_tasks.add_task(
        emit_queue_update,
        centre_id,
        {"centre_id": centre_id, "event": "ARRIVAL_MARKED", "booking_code": booking.booking_code},
    )
    background_tasks.add_task(
        emit_user_notification,
        booking.farmer_id,
        {"title": "Checked In", "booking_code": booking.booking_code},
    )
    return _serialize_staff_booking(booking)


@router.patch("/queue/{queue_id}")
def update_queue_entry(
    queue_id: int,
    payload: QueueUpdateRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_roles("staff", "admin")),
    db: Session = Depends(get_db),
):
    centre_id = get_staff_assigned_centre_id(db, current_user)
    entry = (
        db.query(QueueEntry)
        .filter(QueueEntry.id == queue_id, QueueEntry.centre_id == centre_id)
        .first()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="Queue entry not found for your centre.")

    now = datetime.now(timezone.utc)
    entry.status = payload.status
    if payload.estimated_wait_minutes is not None:
        entry.estimated_wait_minutes = payload.estimated_wait_minutes
    if payload.status == "CALLED":
        entry.called_at = now
    elif payload.status == "SERVING":
        entry.served_at = now
        if entry.booking.status == "BOOKED":
            entry.booking.status = "ARRIVED"
        if entry.booking.procurement_record and entry.booking.procurement_record.current_stage == "BOOKED":
            entry.booking.procurement_record.current_stage = "ARRIVED"
            entry.booking.procurement_record.arrived_at = now
    elif payload.status == "COMPLETED":
        entry.completed_at = now

    # Recalculate wait estimates for waiting tokens
    waiting = (
        db.query(QueueEntry)
        .filter(
            QueueEntry.centre_id == centre_id,
            QueueEntry.queue_date == entry.queue_date,
            QueueEntry.status == "WAITING",
        )
        .order_by(QueueEntry.token_sequence.asc())
        .all()
    )
    for idx, w in enumerate(waiting, start=1):
        w.estimated_wait_minutes = idx * 12

    create_notification(
        db,
        user_id=entry.booking.farmer_id,
        title=f"Queue Update: Token {entry.token_number} is {entry.status}",
        title_hi=f"कतार अपडेट: टोकन {entry.token_number} ({entry.status})",
        message=f"Token {entry.token_number} status changed to {entry.status} at {entry.centre.name}.",
        message_hi=f"{entry.centre.name_hi} पर टोकन {entry.token_number} की स्थिति {entry.status} हो गई है।",
        category="QUEUE",
    )

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="QUEUE_STATUS_UPDATED",
        entity_type="queue_entry",
        entity_id=entry.token_number,
        centre_id=centre_id,
        details={"new_status": payload.status, "booking_code": entry.booking.booking_code},
        ip_address=get_client_ip(request),
    )
    db.commit()

    background_tasks.add_task(
        emit_queue_update,
        centre_id,
        {
            "centre_id": centre_id,
            "event": "QUEUE_UPDATED",
            "token_number": entry.token_number,
            "status": entry.status,
        },
    )
    background_tasks.add_task(
        emit_user_notification,
        entry.booking.farmer_id,
        {"title": f"Token {entry.token_number}: {entry.status}"},
    )
    return {"id": entry.id, "token_number": entry.token_number, "status": entry.status}


@router.patch("/procurement/{procurement_id}", response_model=StaffBookingItemOut)
def update_procurement_stage(
    procurement_id: int,
    payload: ProcurementUpdateRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_roles("staff", "admin")),
    db: Session = Depends(get_db),
):
    centre_id = get_staff_assigned_centre_id(db, current_user)
    pr = (
        db.query(ProcurementRecord)
        .filter(
            ProcurementRecord.id == procurement_id,
            ProcurementRecord.centre_id == centre_id,
        )
        .first()
    )
    if not pr:
        raise HTTPException(
            status_code=404,
            detail="Procurement record not found for your assigned centre.",
        )

    now = datetime.now(timezone.utc)
    pr.staff_id = current_user.id
    if payload.operational_notes:
        pr.operational_notes = payload.operational_notes

    if payload.stage == "WEIGHED":
        if payload.gross_weight_quintals is None:
            raise HTTPException(status_code=400, detail="gross_weight_quintals is required for WEIGHED.")
        tare = payload.tare_weight_quintals or 0.0
        if tare >= payload.gross_weight_quintals:
            raise HTTPException(status_code=400, detail="tare_weight_quintals must be less than gross weight.")
        net = round(payload.gross_weight_quintals - tare, 2)
        pr.gross_weight_quintals = payload.gross_weight_quintals
        pr.tare_weight_quintals = tare
        pr.net_weight_quintals = net
        pr.accepted_quantity_quintals = payload.accepted_quantity_quintals or net
        pr.weighbridge_slip_no = payload.weighbridge_slip_no or f"WB-{pr.centre.code}-{pr.id:04d}"
        pr.weighed_at = now
        pr.current_stage = "WEIGHED"
        pr.booking.status = "WEIGHED"

    elif payload.stage == "QUALITY_CHECKED":
        moisture = payload.moisture_pct if payload.moisture_pct is not None else 11.5
        fm = payload.foreign_matter_pct if payload.foreign_matter_pct is not None else 0.4
        damaged = payload.damaged_grain_pct if payload.damaged_grain_pct is not None else 0.8
        grade = payload.grade or "FAQ"
        passed = (
            payload.quality_passed
            if payload.quality_passed is not None
            else (grade != "REJECTED" and moisture <= pr.crop.moisture_limit_pct + 2.0)
        )
        if pr.quality_check:
            qc = pr.quality_check
            qc.moisture_pct = moisture
            qc.foreign_matter_pct = fm
            qc.damaged_grain_pct = damaged
            qc.grade = grade
            qc.passed = passed
            qc.remarks = payload.quality_remarks
            qc.inspector_id = current_user.id
            qc.checked_at = now
        else:
            qc = QualityCheck(
                procurement_record_id=pr.id,
                inspector_id=current_user.id,
                moisture_pct=moisture,
                foreign_matter_pct=fm,
                damaged_grain_pct=damaged,
                grade=grade,
                passed=passed,
                remarks=payload.quality_remarks,
                checked_at=now,
            )
            db.add(qc)
        if payload.accepted_quantity_quintals:
            pr.accepted_quantity_quintals = payload.accepted_quantity_quintals
        pr.quality_checked_at = now
        pr.current_stage = "QUALITY_CHECKED"
        pr.booking.status = "QUALITY_CHECKED"

    elif payload.stage == "PROCUREMENT_COMPLETED":
        qty = (
            payload.accepted_quantity_quintals
            or pr.accepted_quantity_quintals
            or pr.net_weight_quintals
            or pr.booking.estimated_quantity_quintals
        )
        pr.accepted_quantity_quintals = qty
        pr.net_weight_quintals = pr.net_weight_quintals or qty
        pr.total_amount = round(qty * pr.msp_rate_per_quintal, 2)
        pr.completed_at = now
        pr.current_stage = "PROCUREMENT_COMPLETED"
        pr.booking.status = "PROCUREMENT_COMPLETED"
        if pr.booking.queue_entry:
            pr.booking.queue_entry.status = "COMPLETED"
            pr.booking.queue_entry.completed_at = now
        if pr.booking.digital_token:
            pr.booking.digital_token.is_valid = False

    elif payload.stage in ("PAYMENT_PROCESSING", "PAID"):
        qty = (
            pr.accepted_quantity_quintals
            or pr.net_weight_quintals
            or pr.booking.estimated_quantity_quintals
        )
        pr.accepted_quantity_quintals = qty
        amount = pr.total_amount or round(qty * pr.msp_rate_per_quintal, 2)
        pr.total_amount = amount
        pr.completed_at = pr.completed_at or now
        pr.current_stage = payload.stage
        pr.booking.status = payload.stage

        pay_status = "PROCESSING" if payload.stage == "PAYMENT_PROCESSING" else "PAID"
        if pr.payment_record:
            pr.payment_record.status = pay_status
            pr.payment_record.amount = amount
            pr.payment_record.crop_quantity_quintals = qty
            if pay_status == "PAID":
                pr.payment_record.transaction_date = now
            if payload.payment_remarks:
                pr.payment_record.remarks = payload.payment_remarks
        else:
            ref = f"DEMO-PFMS-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
            db.add(
                PaymentRecord(
                    procurement_record_id=pr.id,
                    farmer_id=pr.farmer_id,
                    crop_quantity_quintals=qty,
                    msp_reference_value=pr.msp_rate_per_quintal,
                    amount=amount,
                    status=pay_status,
                    payment_reference=ref,
                    is_simulated=True,
                    transaction_date=now if pay_status == "PAID" else None,
                    remarks=payload.payment_remarks or "Simulated MSP payment record for demonstration",
                )
            )
        if pr.booking.queue_entry:
            pr.booking.queue_entry.status = "COMPLETED"
            pr.booking.queue_entry.completed_at = pr.booking.queue_entry.completed_at or now

    create_notification(
        db,
        user_id=pr.farmer_id,
        title=f"Procurement Stage: {pr.current_stage.replace('_', ' ')}",
        title_hi=f"खरीद स्थिति: {pr.current_stage}",
        message=f"Booking {pr.booking.booking_code} updated to {pr.current_stage}.",
        message_hi=f"बुकिंग {pr.booking.booking_code} अब {pr.current_stage} चरण में है।",
        category="PAYMENT" if "PAYMENT" in pr.current_stage or pr.current_stage == "PAID" else "PROCUREMENT",
    )

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="PROCUREMENT_STAGE_UPDATED",
        entity_type="procurement_record",
        entity_id=str(pr.id),
        centre_id=centre_id,
        details={
            "booking_code": pr.booking.booking_code,
            "stage": pr.current_stage,
            "accepted_qty": pr.accepted_quantity_quintals,
            "total_amount": pr.total_amount,
        },
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(pr.booking)

    background_tasks.add_task(
        emit_queue_update,
        centre_id,
        {
            "centre_id": centre_id,
            "event": "PROCUREMENT_UPDATED",
            "booking_code": pr.booking.booking_code,
            "stage": pr.current_stage,
        },
    )
    background_tasks.add_task(
        emit_user_notification,
        pr.farmer_id,
        {"title": f"Procurement Update: {pr.current_stage}"},
    )
    return _serialize_staff_booking(pr.booking)


@router.patch("/centre-status")
def update_centre_status(
    payload: CentreStatusUpdateRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_roles("staff", "admin")),
    db: Session = Depends(get_db),
):
    centre_id = get_staff_assigned_centre_id(db, current_user)
    centre = db.query(ProcurementCentre).filter(ProcurementCentre.id == centre_id).first()
    if not centre:
        raise HTTPException(status_code=404, detail="Centre not found.")

    centre.operational_status = payload.operational_status
    if payload.equipment_status is not None:
        centre.equipment_status = payload.equipment_status
    if payload.staff_available_count is not None:
        centre.staff_available_count = payload.staff_available_count
    if payload.operational_notes is not None:
        centre.operational_notes = payload.operational_notes

    # Alert farmers with active bookings today if centre becomes DELAYED or UNAVAILABLE
    if payload.operational_status in ("DELAYED", "UNAVAILABLE"):
        today_bookings = (
            db.query(Booking)
            .filter(
                Booking.centre_id == centre_id,
                Booking.booking_date == date.today(),
                Booking.status == "BOOKED",
            )
            .all()
        )
        notified_ids = set()
        for b in today_bookings:
            if b.farmer_id not in notified_ids:
                notified_ids.add(b.farmer_id)
                create_notification(
                    db,
                    user_id=b.farmer_id,
                    title=f"Centre Alert: {centre.name} is {payload.operational_status}",
                    title_hi=f"केंद्र सूचना: {centre.name_hi} ({payload.operational_status})",
                    message=payload.operational_notes
                    or f"Please check Smart Centre Readiness before travelling to {centre.name}.",
                    message_hi=payload.operational_notes
                    or f"मंडी निकलने से पहले स्मार्ट सेंटर रेडीनेस जांचें।",
                    category="CENTRE_ALERT",
                    channel="SMS_MOCK",
                )

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="CENTRE_STATUS_UPDATED",
        entity_type="procurement_centre",
        entity_id=str(centre.id),
        centre_id=centre.id,
        details={
            "operational_status": centre.operational_status,
            "equipment_status": centre.equipment_status,
            "notes": centre.operational_notes,
        },
        ip_address=get_client_ip(request),
    )
    db.commit()

    background_tasks.add_task(
        emit_centre_status,
        centre.id,
        {
            "centre_id": centre.id,
            "operational_status": centre.operational_status,
            "equipment_status": centre.equipment_status,
            "operational_notes": centre.operational_notes,
        },
    )
    return {
        "centre_id": centre.id,
        "operational_status": centre.operational_status,
        "equipment_status": centre.equipment_status,
        "staff_available_count": centre.staff_available_count,
        "operational_notes": centre.operational_notes,
    }


@router.get("/reports")
def get_staff_daily_report(
    report_date: Optional[date] = Query(default=None),
    current_user: User = Depends(require_roles("staff", "admin")),
    db: Session = Depends(get_db),
):
    centre_id = get_staff_assigned_centre_id(db, current_user)
    day = report_date or date.today()
    bookings = (
        db.query(Booking)
        .filter(Booking.centre_id == centre_id, Booking.booking_date == day)
        .all()
    )
    total_qty = sum(
        (b.procurement_record.accepted_quantity_quintals or 0.0)
        for b in bookings
        if b.procurement_record
    )
    total_msp_val = sum(
        (b.procurement_record.total_amount or 0.0)
        for b in bookings
        if b.procurement_record
    )
    return {
        "centre_id": centre_id,
        "date": day.isoformat(),
        "total_bookings": len(bookings),
        "completed_count": sum(
            1
            for b in bookings
            if b.status in ("PROCUREMENT_COMPLETED", "PAYMENT_PROCESSING", "PAID")
        ),
        "total_procured_quintals": round(total_qty, 2),
        "total_msp_amount": round(total_msp_val, 2),
        "records": [_serialize_staff_booking(b) for b in bookings],
    }

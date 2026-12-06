from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.bookings import QueueEntry
from app.models.catalog import Crop, ProcurementSeason, SlotSchedule
from app.models.centres import ProcurementCentre
from app.schemas.centre import (
    CentreOut,
    CentreQueueOut,
    CropOut,
    QueueEntryOut,
    ReadinessOut,
    SeasonOut,
    SlotAvailabilityOut,
)
from app.services.readiness_service import (
    compute_smart_slot_recommendations,
    evaluate_centre_readiness,
)

router = APIRouter(tags=["Centres & Catalog"])


@router.get("/crops", response_model=List[CropOut])
def list_crops(db: Session = Depends(get_db)):
    return db.query(Crop).filter(Crop.is_active.is_(True)).order_by(Crop.name.asc()).all()


@router.get("/seasons", response_model=List[SeasonOut])
def list_seasons(db: Session = Depends(get_db)):
    return db.query(ProcurementSeason).order_by(ProcurementSeason.start_date.desc()).all()


@router.get("/centres", response_model=List[CentreOut])
def list_centres(
    search: Optional[str] = Query(default=None),
    state: Optional[str] = Query(default=None),
    district: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    q = db.query(ProcurementCentre).filter(ProcurementCentre.is_active.is_(True))
    if search:
        like = f"%{search.strip()}%"
        q = q.filter(
            or_(
                ProcurementCentre.name.ilike(like),
                ProcurementCentre.code.ilike(like),
                ProcurementCentre.district.ilike(like),
            )
        )
    if state:
        q = q.filter(ProcurementCentre.state.ilike(f"%{state.strip()}%"))
    if district:
        q = q.filter(ProcurementCentre.district.ilike(f"%{district.strip()}%"))
    if status:
        q = q.filter(ProcurementCentre.operational_status == status.upper())
    return q.order_by(ProcurementCentre.district.asc(), ProcurementCentre.name.asc()).all()


@router.get("/centres/{centre_id}", response_model=CentreOut)
def get_centre(centre_id: int, db: Session = Depends(get_db)):
    centre = db.query(ProcurementCentre).filter(ProcurementCentre.id == centre_id).first()
    if not centre:
        raise HTTPException(status_code=404, detail="Procurement centre not found.")
    return centre


@router.get("/centres/{centre_id}/availability", response_model=List[SlotAvailabilityOut])
def get_centre_availability(
    centre_id: int,
    slot_date: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
):
    centre = db.query(ProcurementCentre).filter(ProcurementCentre.id == centre_id).first()
    if not centre:
        raise HTTPException(status_code=404, detail="Procurement centre not found.")

    target_date = slot_date or date.today()
    slots = (
        db.query(SlotSchedule)
        .filter(
            SlotSchedule.centre_id == centre_id,
            SlotSchedule.slot_date == target_date,
        )
        .order_by(SlotSchedule.start_time.asc())
        .all()
    )
    return compute_smart_slot_recommendations(slots)


@router.get("/centres/{centre_id}/queue", response_model=CentreQueueOut)
def get_centre_queue(
    centre_id: int,
    queue_date: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
):
    centre = db.query(ProcurementCentre).filter(ProcurementCentre.id == centre_id).first()
    if not centre:
        raise HTTPException(status_code=404, detail="Procurement centre not found.")

    target_date = queue_date or date.today()
    entries = (
        db.query(QueueEntry)
        .filter(
            QueueEntry.centre_id == centre_id,
            QueueEntry.queue_date == target_date,
        )
        .order_by(QueueEntry.token_sequence.asc())
        .all()
    )

    serving = next((e for e in entries if e.status == "SERVING"), None)
    if not serving:
        serving = next((e for e in entries if e.status == "CALLED"), None)

    waiting_entries = [e for e in entries if e.status in ("WAITING", "CALLED")]
    position_map = {e.id: idx + 1 for idx, e in enumerate(waiting_entries)}

    out_entries: List[QueueEntryOut] = []
    for e in entries:
        out_entries.append(
            QueueEntryOut(
                id=e.id,
                booking_id=e.booking_id,
                booking_code=e.booking.booking_code,
                farmer_name=e.booking.farmer.full_name,
                crop_name=e.booking.crop.name,
                token_number=e.token_number,
                token_sequence=e.token_sequence,
                status=e.status,
                estimated_wait_minutes=e.estimated_wait_minutes,
                queue_position=position_map.get(e.id, 0),
                checked_in_at=e.checked_in_at,
                called_at=e.called_at,
            )
        )

    return CentreQueueOut(
        centre_id=centre.id,
        centre_name=centre.name,
        operational_status=centre.operational_status,
        current_serving_token=serving.token_number if serving else None,
        waiting_count=len(waiting_entries),
        entries=out_entries,
    )


@router.get("/centres/{centre_id}/readiness", response_model=ReadinessOut)
def get_centre_readiness(
    centre_id: int,
    target_date: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
):
    centre = db.query(ProcurementCentre).filter(ProcurementCentre.id == centre_id).first()
    if not centre:
        raise HTTPException(status_code=404, detail="Procurement centre not found.")
    return evaluate_centre_readiness(db, centre, target_date)

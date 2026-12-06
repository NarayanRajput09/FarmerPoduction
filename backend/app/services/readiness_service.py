from datetime import date, datetime, timezone
from typing import Any, Dict, List

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.integrations.weather_adapter import get_centre_weather
from app.models.bookings import QueueEntry
from app.models.catalog import SlotSchedule
from app.models.centres import ProcurementCentre


def evaluate_centre_readiness(db: Session, centre: ProcurementCentre, target_date: date | None = None) -> Dict[str, Any]:
    """
    Transparent rule-based Smart Centre Readiness engine (NO WASTED TRIP).
    Evaluates:
      1. Centre operational_status (OPERATIONAL / DELAYED / UNAVAILABLE)
      2. Equipment readiness (READY / MAINTENANCE / OFFLINE)
      3. Staff availability count
      4. Active queue waiting count & estimated wait time
      5. Remaining slot capacity for target_date (defaults to today)
    Returns GO, WAIT, or RESCHEDULE with clear human-readable reasons.
    """
    check_date = target_date or date.today()
    reasons: List[str] = []

    waiting_count = (
        db.query(func.count(QueueEntry.id))
        .filter(
            QueueEntry.centre_id == centre.id,
            QueueEntry.queue_date == check_date,
            QueueEntry.status.in_(["WAITING", "CALLED"]),
        )
        .scalar()
        or 0
    )

    slots_today = (
        db.query(SlotSchedule)
        .filter(
            SlotSchedule.centre_id == centre.id,
            SlotSchedule.slot_date == check_date,
            SlotSchedule.is_active.is_(True),
        )
        .all()
    )
    available_slots_today = sum(max(0, s.max_capacity - s.booked_count) for s in slots_today)
    est_wait_minutes = waiting_count * 12

    if not centre.is_active or centre.operational_status == "UNAVAILABLE":
        recommendation = "RESCHEDULE"
        reasons.append("Centre is currently marked UNAVAILABLE for procurement.")
        if centre.operational_notes:
            reasons.append(f"Staff note: {centre.operational_notes}")
    elif centre.equipment_status == "OFFLINE":
        recommendation = "RESCHEDULE"
        reasons.append("Weighbridge or moisture testing equipment is OFFLINE.")
    elif centre.staff_available_count <= 0:
        recommendation = "RESCHEDULE"
        reasons.append("No procurement staff currently on duty at this centre.")
    elif centre.operational_status == "DELAYED":
        recommendation = "WAIT"
        reasons.append("Centre reported a temporary operational delay.")
        if centre.operational_notes:
            reasons.append(f"Staff note: {centre.operational_notes}")
    elif centre.equipment_status == "MAINTENANCE":
        recommendation = "WAIT"
        reasons.append("Weighing equipment is undergoing partial maintenance; expect slower throughput.")
    elif waiting_count >= 8 or est_wait_minutes >= 90:
        recommendation = "WAIT"
        reasons.append(
            f"High live queue ({waiting_count} farmers waiting, ~{est_wait_minutes} min estimated wait)."
        )
    else:
        recommendation = "GO"
        reasons.append("Centre is OPERATIONAL with active staff and ready weighing equipment.")
        reasons.append(f"Normal queue load ({waiting_count} waiting, ~{est_wait_minutes} min wait).")

    if available_slots_today == 0 and recommendation == "GO":
        reasons.append("Note: All slots for today are booked; existing confirmed slot holders may proceed.")

    weather = get_centre_weather(centre.latitude, centre.longitude, centre.district)

    return {
        "centre_id": centre.id,
        "centre_name": centre.name,
        "recommendation": recommendation,
        "operational_status": centre.operational_status,
        "equipment_status": centre.equipment_status,
        "staff_available_count": centre.staff_available_count,
        "queue_waiting_count": waiting_count,
        "estimated_wait_minutes": est_wait_minutes,
        "available_slots_today": available_slots_today,
        "reasons": reasons,
        "weather": weather,
        "checked_at": datetime.now(timezone.utc),
    }


def compute_smart_slot_recommendations(slots: List[SlotSchedule]) -> List[Dict[str, Any]]:
    """
    Rank available slots transparently using remaining capacity ratio and workload balance.
    """
    results: List[Dict[str, Any]] = []
    best_slot_id = None
    best_score = -1.0

    for slot in slots:
        remaining_slots = max(0, slot.max_capacity - slot.booked_count)
        remaining_qty = max(0.0, round(slot.max_quantity_quintals - slot.booked_quantity_quintals, 2))
        if slot.is_active and remaining_slots > 0 and remaining_qty > 0:
            cap_ratio = remaining_slots / max(1, slot.max_capacity)
            qty_ratio = remaining_qty / max(1.0, slot.max_quantity_quintals)
            score = round(0.6 * cap_ratio + 0.4 * qty_ratio, 4)
            if score > best_score:
                best_score = score
                best_slot_id = slot.id

    for slot in slots:
        remaining_slots = max(0, slot.max_capacity - slot.booked_count)
        remaining_qty = max(0.0, round(slot.max_quantity_quintals - slot.booked_quantity_quintals, 2))
        is_recommended = slot.id == best_slot_id
        reason = None
        if is_recommended:
            reason = (
                f"Lowest congestion ({remaining_slots}/{slot.max_capacity} slots free, "
                f"{remaining_qty:.1f} qtl capacity remaining)"
            )
        elif remaining_slots == 0:
            reason = "Slot full"
        results.append(
            {
                "id": slot.id,
                "centre_id": slot.centre_id,
                "slot_date": slot.slot_date,
                "start_time": slot.start_time,
                "end_time": slot.end_time,
                "slot_label": slot.slot_label,
                "max_capacity": slot.max_capacity,
                "booked_count": slot.booked_count,
                "remaining_slots": remaining_slots,
                "max_quantity_quintals": slot.max_quantity_quintals,
                "booked_quantity_quintals": slot.booked_quantity_quintals,
                "remaining_quantity_quintals": remaining_qty,
                "is_active": slot.is_active,
                "recommended": is_recommended,
                "recommendation_reason": reason,
            }
        )
    return results

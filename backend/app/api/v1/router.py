from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.v1 import admin, auth, centres, farmer, government, staff
from app.core.database import get_db
from app.models.bookings import Booking
from app.models.centres import ProcurementCentre
from app.models.procurement import ProcurementRecord
from app.models.users import User

api_router = APIRouter(prefix="/api/v1")

api_router.include_router(auth.router)
api_router.include_router(centres.router)
api_router.include_router(farmer.router)
api_router.include_router(staff.router)
api_router.include_router(government.router)
api_router.include_router(admin.router)


@api_router.get("/public/stats", tags=["Public"])
def public_demo_stats(db: Session = Depends(get_db)):
    """Public landing-page demo statistics backed by the database."""
    farmers = db.query(User).filter(User.role == "farmer").count()
    centres = db.query(ProcurementCentre).filter(ProcurementCentre.is_active.is_(True)).count()
    bookings = db.query(Booking).count()
    procured_qtl = sum(
        (r.accepted_quantity_quintals or 0.0) for r in db.query(ProcurementRecord).all()
    )
    return {
        "is_demo_data": True,
        "label": "Live Demo Environment Metrics",
        "registered_farmers": farmers,
        "active_centres": centres,
        "total_bookings": bookings,
        "procured_quintals": round(procured_qtl, 2),
    }

from datetime import datetime
from typing import Optional
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, utc_now


class ProcurementCentre(TimestampMixin, Base):
    __tablename__ = "procurement_centres"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    code: Mapped[str] = mapped_column(String(40), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    name_hi: Mapped[str] = mapped_column(String(160), nullable=False)
    state: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    district: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    address: Mapped[str] = mapped_column(String(255), nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    daily_capacity_slots: Mapped[int] = mapped_column(Integer, default=40, nullable=False)
    daily_capacity_quintals: Mapped[float] = mapped_column(Float, default=1200.0, nullable=False)
    operational_status: Mapped[str] = mapped_column(
        String(32), default="OPERATIONAL", index=True, nullable=False
    )
    equipment_status: Mapped[str] = mapped_column(
        String(32), default="READY", nullable=False
    )
    staff_available_count: Mapped[int] = mapped_column(Integer, default=4, nullable=False)
    operational_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    contact_phone: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    open_time: Mapped[str] = mapped_column(String(10), default="08:00", nullable=False)
    close_time: Mapped[str] = mapped_column(String(10), default="18:00", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    staff_assignments: Mapped[list["CentreStaffAssignment"]] = relationship(
        back_populates="centre", cascade="all, delete-orphan"
    )
    slot_schedules: Mapped[list["SlotSchedule"]] = relationship(
        back_populates="centre", cascade="all, delete-orphan"
    )


class CentreStaffAssignment(TimestampMixin, Base):
    __tablename__ = "centre_staff_assignments"
    __table_args__ = (
        UniqueConstraint("user_id", "centre_id", name="uq_staff_centre"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    centre_id: Mapped[int] = mapped_column(
        ForeignKey("procurement_centres.id", ondelete="CASCADE"), index=True, nullable=False
    )
    designation: Mapped[str] = mapped_column(String(80), default="Centre Operator", nullable=False)
    is_primary: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    assigned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )

    user: Mapped["User"] = relationship(back_populates="staff_assignments")
    centre: Mapped["ProcurementCentre"] = relationship(back_populates="staff_assignments")

from datetime import date
from typing import Optional
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    Float,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin


class Crop(TimestampMixin, Base):
    __tablename__ = "crops"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    code: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    name_hi: Mapped[str] = mapped_column(String(100), nullable=False)
    category: Mapped[str] = mapped_column(String(60), default="CEREAL", nullable=False)
    msp_per_quintal: Mapped[float] = mapped_column(Float, nullable=False)
    unit: Mapped[str] = mapped_column(String(20), default="quintal", nullable=False)
    moisture_limit_pct: Mapped[float] = mapped_column(Float, default=14.0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class ProcurementSeason(TimestampMixin, Base):
    __tablename__ = "procurement_seasons"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    name_hi: Mapped[str] = mapped_column(String(100), nullable=False)
    season_type: Mapped[str] = mapped_column(String(30), nullable=False)  # RABI, KHARIF, ZAID
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class SlotSchedule(TimestampMixin, Base):
    __tablename__ = "slot_schedules"
    __table_args__ = (
        UniqueConstraint("centre_id", "slot_date", "start_time", name="uq_centre_date_time"),
        CheckConstraint("booked_count >= 0", name="ck_booked_count_non_negative"),
        CheckConstraint("booked_count <= max_capacity", name="ck_booked_count_within_capacity"),
        CheckConstraint("booked_quantity_quintals >= 0", name="ck_booked_qty_non_negative"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    centre_id: Mapped[int] = mapped_column(
        ForeignKey("procurement_centres.id", ondelete="CASCADE"), index=True, nullable=False
    )
    season_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("procurement_seasons.id", ondelete="SET NULL"), nullable=True
    )
    slot_date: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    start_time: Mapped[str] = mapped_column(String(10), nullable=False)
    end_time: Mapped[str] = mapped_column(String(10), nullable=False)
    slot_label: Mapped[str] = mapped_column(String(60), nullable=False)
    max_capacity: Mapped[int] = mapped_column(Integer, default=10, nullable=False)
    booked_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    max_quantity_quintals: Mapped[float] = mapped_column(Float, default=300.0, nullable=False)
    booked_quantity_quintals: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    centre: Mapped["ProcurementCentre"] = relationship(back_populates="slot_schedules")
    season: Mapped[Optional["ProcurementSeason"]] = relationship()

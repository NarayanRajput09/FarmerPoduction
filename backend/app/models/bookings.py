from datetime import date, datetime
from typing import Optional
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, utc_now


class Booking(TimestampMixin, Base):
    __tablename__ = "bookings"
    __table_args__ = (
        CheckConstraint("estimated_quantity_quintals > 0", name="ck_booking_qty_positive"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    booking_code: Mapped[str] = mapped_column(String(40), unique=True, index=True, nullable=False)
    farmer_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    centre_id: Mapped[int] = mapped_column(
        ForeignKey("procurement_centres.id", ondelete="RESTRICT"), index=True, nullable=False
    )
    crop_id: Mapped[int] = mapped_column(
        ForeignKey("crops.id", ondelete="RESTRICT"), index=True, nullable=False
    )
    season_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("procurement_seasons.id", ondelete="SET NULL"), nullable=True
    )
    slot_id: Mapped[int] = mapped_column(
        ForeignKey("slot_schedules.id", ondelete="RESTRICT"), index=True, nullable=False
    )
    booking_date: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    estimated_quantity_quintals: Mapped[float] = mapped_column(Float, nullable=False)
    status: Mapped[str] = mapped_column(String(40), default="BOOKED", index=True, nullable=False)
    rescheduled_from_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("bookings.id", ondelete="SET NULL"), nullable=True
    )
    cancellation_reason: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    farmer: Mapped["User"] = relationship(foreign_keys=[farmer_id])
    centre: Mapped["ProcurementCentre"] = relationship()
    crop: Mapped["Crop"] = relationship()
    slot: Mapped["SlotSchedule"] = relationship()
    digital_token: Mapped[Optional["DigitalToken"]] = relationship(
        back_populates="booking", uselist=False, cascade="all, delete-orphan"
    )
    queue_entry: Mapped[Optional["QueueEntry"]] = relationship(
        back_populates="booking", uselist=False, cascade="all, delete-orphan"
    )
    procurement_record: Mapped[Optional["ProcurementRecord"]] = relationship(
        back_populates="booking", uselist=False, cascade="all, delete-orphan"
    )


class DigitalToken(TimestampMixin, Base):
    __tablename__ = "digital_tokens"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    booking_id: Mapped[int] = mapped_column(
        ForeignKey("bookings.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    token_number: Mapped[str] = mapped_column(String(24), index=True, nullable=False)
    token_sequence: Mapped[int] = mapped_column(Integer, nullable=False)
    qr_payload: Mapped[str] = mapped_column(Text, nullable=False)
    qr_signature: Mapped[str] = mapped_column(String(128), nullable=False)
    issued_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    is_valid: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    booking: Mapped["Booking"] = relationship(back_populates="digital_token")


class QueueEntry(TimestampMixin, Base):
    __tablename__ = "queue_entries"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    booking_id: Mapped[int] = mapped_column(
        ForeignKey("bookings.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    centre_id: Mapped[int] = mapped_column(
        ForeignKey("procurement_centres.id", ondelete="CASCADE"), index=True, nullable=False
    )
    queue_date: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    token_number: Mapped[str] = mapped_column(String(24), index=True, nullable=False)
    token_sequence: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="WAITING", index=True, nullable=False)
    estimated_wait_minutes: Mapped[int] = mapped_column(Integer, default=20, nullable=False)
    checked_in_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    called_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    served_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    booking: Mapped["Booking"] = relationship(back_populates="queue_entry")
    centre: Mapped["ProcurementCentre"] = relationship()

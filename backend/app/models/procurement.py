from datetime import datetime
from typing import Optional
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, utc_now


PROCUREMENT_STAGES = [
    "BOOKED",
    "ARRIVED",
    "WEIGHED",
    "QUALITY_CHECKED",
    "PROCUREMENT_COMPLETED",
    "PAYMENT_PROCESSING",
    "PAID",
]


class ProcurementRecord(TimestampMixin, Base):
    __tablename__ = "procurement_records"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    booking_id: Mapped[int] = mapped_column(
        ForeignKey("bookings.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    farmer_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    centre_id: Mapped[int] = mapped_column(
        ForeignKey("procurement_centres.id", ondelete="RESTRICT"), index=True, nullable=False
    )
    crop_id: Mapped[int] = mapped_column(
        ForeignKey("crops.id", ondelete="RESTRICT"), index=True, nullable=False
    )
    staff_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    current_stage: Mapped[str] = mapped_column(
        String(40), default="BOOKED", index=True, nullable=False
    )
    gross_weight_quintals: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    tare_weight_quintals: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    net_weight_quintals: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    accepted_quantity_quintals: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    msp_rate_per_quintal: Mapped[float] = mapped_column(Float, nullable=False)
    total_amount: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    weighbridge_slip_no: Mapped[Optional[str]] = mapped_column(String(60), nullable=True)
    operational_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    arrived_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    weighed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    quality_checked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    booking: Mapped["Booking"] = relationship(back_populates="procurement_record")
    farmer: Mapped["User"] = relationship(foreign_keys=[farmer_id])
    staff: Mapped[Optional["User"]] = relationship(foreign_keys=[staff_id])
    centre: Mapped["ProcurementCentre"] = relationship()
    crop: Mapped["Crop"] = relationship()
    quality_check: Mapped[Optional["QualityCheck"]] = relationship(
        back_populates="procurement_record", uselist=False, cascade="all, delete-orphan"
    )
    payment_record: Mapped[Optional["PaymentRecord"]] = relationship(
        back_populates="procurement_record", uselist=False, cascade="all, delete-orphan"
    )


class QualityCheck(TimestampMixin, Base):
    __tablename__ = "quality_checks"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    procurement_record_id: Mapped[int] = mapped_column(
        ForeignKey("procurement_records.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    inspector_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    moisture_pct: Mapped[float] = mapped_column(Float, nullable=False)
    foreign_matter_pct: Mapped[float] = mapped_column(Float, default=0.5, nullable=False)
    damaged_grain_pct: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    grade: Mapped[str] = mapped_column(String(30), default="FAQ", nullable=False)
    passed: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    remarks: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    checked_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )

    procurement_record: Mapped["ProcurementRecord"] = relationship(back_populates="quality_check")
    inspector: Mapped["User"] = relationship()


class PaymentRecord(TimestampMixin, Base):
    __tablename__ = "payment_records"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    procurement_record_id: Mapped[int] = mapped_column(
        ForeignKey("procurement_records.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    farmer_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    crop_quantity_quintals: Mapped[float] = mapped_column(Float, nullable=False)
    msp_reference_value: Mapped[float] = mapped_column(Float, nullable=False)
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="PENDING", index=True, nullable=False)
    payment_reference: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    is_simulated: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    transaction_date: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    remarks: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    procurement_record: Mapped["ProcurementRecord"] = relationship(back_populates="payment_record")
    farmer: Mapped["User"] = relationship()

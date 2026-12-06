from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class BookingCreateRequest(BaseModel):
    centre_id: int = Field(..., gt=0)
    crop_id: int = Field(..., gt=0)
    slot_id: int = Field(..., gt=0)
    estimated_quantity_quintals: float = Field(..., gt=0.1, le=500.0)
    notes: Optional[str] = Field(default=None, max_length=500)


class BookingUpdateRequest(BaseModel):
    action: str = Field(..., pattern="^(cancel|reschedule)$")
    new_slot_id: Optional[int] = Field(default=None, gt=0)
    reason: Optional[str] = Field(default=None, max_length=255)


class DigitalTokenOut(BaseModel):
    id: int
    token_number: str
    token_sequence: int
    qr_payload: str
    qr_signature: str
    issued_at: datetime
    expires_at: datetime
    is_valid: bool

    model_config = {"from_attributes": True}


class QualityCheckOut(BaseModel):
    moisture_pct: float
    foreign_matter_pct: float
    damaged_grain_pct: float
    grade: str
    passed: bool
    remarks: Optional[str] = None
    checked_at: datetime

    model_config = {"from_attributes": True}


class PaymentOut(BaseModel):
    id: int
    procurement_record_id: int
    crop_quantity_quintals: float
    msp_reference_value: float
    amount: float
    status: str
    payment_reference: str
    is_simulated: bool
    transaction_date: Optional[datetime] = None
    remarks: Optional[str] = None
    crop_name: Optional[str] = None
    centre_name: Optional[str] = None
    booking_code: Optional[str] = None

    model_config = {"from_attributes": True}


class ProcurementTimelineOut(BaseModel):
    id: int
    booking_id: int
    booking_code: str
    crop_name: str
    centre_name: str
    current_stage: str
    stages: List[str]
    gross_weight_quintals: Optional[float] = None
    tare_weight_quintals: Optional[float] = None
    net_weight_quintals: Optional[float] = None
    accepted_quantity_quintals: Optional[float] = None
    msp_rate_per_quintal: float
    total_amount: Optional[float] = None
    weighbridge_slip_no: Optional[str] = None
    operational_notes: Optional[str] = None
    arrived_at: Optional[datetime] = None
    weighed_at: Optional[datetime] = None
    quality_checked_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    quality_check: Optional[QualityCheckOut] = None
    payment_record: Optional[PaymentOut] = None


class BookingOut(BaseModel):
    id: int
    booking_code: str
    farmer_id: int
    farmer_name: str
    centre_id: int
    centre_name: str
    centre_district: str
    crop_id: int
    crop_name: str
    crop_name_hi: str
    slot_id: int
    slot_label: str
    start_time: str
    end_time: str
    booking_date: date
    estimated_quantity_quintals: float
    status: str
    notes: Optional[str] = None
    cancellation_reason: Optional[str] = None
    created_at: datetime
    digital_token: Optional[DigitalTokenOut] = None
    queue_position: Optional[int] = None
    estimated_wait_minutes: Optional[int] = None
    current_serving_token: Optional[str] = None
    readiness_recommendation: Optional[str] = None


class NotificationOut(BaseModel):
    id: int
    title: str
    title_hi: str
    message: str
    message_hi: str
    category: str
    channel: str
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class FarmerDashboardOut(BaseModel):
    farmer: dict
    total_bookings: int
    upcoming_booking: Optional[BookingOut] = None
    active_token: Optional[DigitalTokenOut] = None
    queue_position: Optional[int] = None
    current_serving_token: Optional[str] = None
    estimated_wait_minutes: Optional[int] = None
    readiness_status: Optional[dict] = None
    total_procured_quintals: float
    total_paid_amount: float
    pending_payment_amount: float
    unread_notifications: int
    recent_notifications: List[NotificationOut]

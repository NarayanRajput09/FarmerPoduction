from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class ArrivalCheckInRequest(BaseModel):
    booking_code: Optional[str] = None
    token_number: Optional[str] = None
    qr_payload: Optional[str] = None
    notes: Optional[str] = Field(default=None, max_length=255)


class QueueUpdateRequest(BaseModel):
    status: str = Field(..., pattern="^(WAITING|CALLED|SERVING|COMPLETED|SKIPPED)$")
    estimated_wait_minutes: Optional[int] = Field(default=None, ge=0, le=600)


class ProcurementUpdateRequest(BaseModel):
    stage: str = Field(
        ...,
        pattern="^(WEIGHED|QUALITY_CHECKED|PROCUREMENT_COMPLETED|PAYMENT_PROCESSING|PAID)$",
    )
    gross_weight_quintals: Optional[float] = Field(default=None, gt=0, le=1000)
    tare_weight_quintals: Optional[float] = Field(default=None, ge=0, le=500)
    accepted_quantity_quintals: Optional[float] = Field(default=None, gt=0, le=500)
    weighbridge_slip_no: Optional[str] = Field(default=None, max_length=60)
    moisture_pct: Optional[float] = Field(default=None, ge=0, le=40)
    foreign_matter_pct: Optional[float] = Field(default=None, ge=0, le=20)
    damaged_grain_pct: Optional[float] = Field(default=None, ge=0, le=30)
    grade: Optional[str] = Field(default=None, pattern="^(FAQ|GRADE_A|CONDITIONAL|REJECTED)$")
    quality_passed: Optional[bool] = None
    quality_remarks: Optional[str] = Field(default=None, max_length=255)
    operational_notes: Optional[str] = Field(default=None, max_length=500)
    payment_remarks: Optional[str] = Field(default=None, max_length=255)


class CentreStatusUpdateRequest(BaseModel):
    operational_status: str = Field(..., pattern="^(OPERATIONAL|DELAYED|UNAVAILABLE)$")
    equipment_status: Optional[str] = Field(default=None, pattern="^(READY|MAINTENANCE|OFFLINE)$")
    staff_available_count: Optional[int] = Field(default=None, ge=0, le=100)
    operational_notes: Optional[str] = Field(default=None, max_length=500)


class StaffBookingItemOut(BaseModel):
    id: int
    booking_code: str
    farmer_id: int
    farmer_name: str
    farmer_mobile: str
    farmer_village: str
    crop_name: str
    slot_label: str
    start_time: str
    end_time: str
    booking_date: str
    estimated_quantity_quintals: float
    status: str
    token_number: Optional[str] = None
    queue_id: Optional[int] = None
    queue_status: Optional[str] = None
    procurement_id: Optional[int] = None
    current_stage: Optional[str] = None
    net_weight_quintals: Optional[float] = None
    total_amount: Optional[float] = None
    payment_status: Optional[str] = None


class StaffDashboardOut(BaseModel):
    centre: dict
    todays_bookings_count: int
    total_farmers_expected: int
    farmers_arrived: int
    pending_tokens: int
    completed_procurement: int
    current_serving_token: Optional[str] = None
    queue: List[dict]

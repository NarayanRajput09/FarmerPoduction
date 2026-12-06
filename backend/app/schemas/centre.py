from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel


class CropOut(BaseModel):
    id: int
    code: str
    name: str
    name_hi: str
    category: str
    msp_per_quintal: float
    unit: str
    moisture_limit_pct: float
    is_active: bool

    model_config = {"from_attributes": True}


class SeasonOut(BaseModel):
    id: int
    name: str
    name_hi: str
    season_type: str
    start_date: date
    end_date: date
    is_active: bool

    model_config = {"from_attributes": True}


class CentreOut(BaseModel):
    id: int
    code: str
    name: str
    name_hi: str
    state: str
    district: str
    address: str
    latitude: float
    longitude: float
    daily_capacity_slots: int
    daily_capacity_quintals: float
    operational_status: str
    equipment_status: str
    staff_available_count: int
    operational_notes: Optional[str] = None
    contact_phone: Optional[str] = None
    open_time: str
    close_time: str
    is_active: bool

    model_config = {"from_attributes": True}


class SlotAvailabilityOut(BaseModel):
    id: int
    centre_id: int
    slot_date: date
    start_time: str
    end_time: str
    slot_label: str
    max_capacity: int
    booked_count: int
    remaining_slots: int
    max_quantity_quintals: float
    booked_quantity_quintals: float
    remaining_quantity_quintals: float
    is_active: bool
    recommended: bool = False
    recommendation_reason: Optional[str] = None


class WeatherInfoOut(BaseModel):
    source: str
    is_live: bool
    is_demo: bool
    available: bool
    temperature_c: Optional[float] = None
    condition: str
    humidity_pct: Optional[int] = None
    advisory: str


class ReadinessOut(BaseModel):
    centre_id: int
    centre_name: str
    recommendation: str  # GO | WAIT | RESCHEDULE
    operational_status: str
    equipment_status: str
    staff_available_count: int
    queue_waiting_count: int
    estimated_wait_minutes: int
    available_slots_today: int
    reasons: List[str]
    weather: WeatherInfoOut
    checked_at: datetime


class QueueEntryOut(BaseModel):
    id: int
    booking_id: int
    booking_code: str
    farmer_name: str
    crop_name: str
    token_number: str
    token_sequence: int
    status: str
    estimated_wait_minutes: int
    queue_position: int
    checked_in_at: Optional[datetime] = None
    called_at: Optional[datetime] = None


class CentreQueueOut(BaseModel):
    centre_id: int
    centre_name: str
    operational_status: str
    current_serving_token: Optional[str] = None
    waiting_count: int
    entries: List[QueueEntryOut]

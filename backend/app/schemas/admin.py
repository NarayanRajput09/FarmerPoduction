from datetime import date, datetime
from typing import Optional
from pydantic import BaseModel, Field


class AdminUserCreateRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    mobile_number: str = Field(..., min_length=10, max_length=15)
    email: Optional[str] = Field(default=None, max_length=160)
    password: str = Field(..., min_length=6, max_length=100)
    role: str = Field(..., pattern="^(farmer|staff|officer|admin)$")
    state: str = Field(..., min_length=2, max_length=80)
    district: str = Field(..., min_length=2, max_length=80)
    village: str = Field(..., min_length=2, max_length=120)
    assigned_centre_id: Optional[int] = None


class AdminUserUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    role: Optional[str] = Field(default=None, pattern="^(farmer|staff|officer|admin)$")
    state: Optional[str] = None
    district: Optional[str] = None
    village: Optional[str] = None
    is_active: Optional[bool] = None
    assigned_centre_id: Optional[int] = None


class AdminCentreCreateRequest(BaseModel):
    code: str = Field(..., min_length=3, max_length=40)
    name: str = Field(..., min_length=3, max_length=160)
    name_hi: str = Field(..., min_length=2, max_length=160)
    state: str
    district: str
    address: str
    latitude: float
    longitude: float
    daily_capacity_slots: int = Field(default=40, ge=1, le=500)
    daily_capacity_quintals: float = Field(default=1200.0, ge=10, le=50000)
    operational_status: str = Field(default="OPERATIONAL", pattern="^(OPERATIONAL|DELAYED|UNAVAILABLE)$")
    equipment_status: str = Field(default="READY", pattern="^(READY|MAINTENANCE|OFFLINE)$")
    staff_available_count: int = Field(default=4, ge=0, le=100)
    contact_phone: Optional[str] = None
    open_time: str = "08:00"
    close_time: str = "18:00"


class AdminCentreUpdateRequest(BaseModel):
    name: Optional[str] = None
    name_hi: Optional[str] = None
    daily_capacity_slots: Optional[int] = Field(default=None, ge=1, le=500)
    daily_capacity_quintals: Optional[float] = Field(default=None, ge=10, le=50000)
    operational_status: Optional[str] = Field(default=None, pattern="^(OPERATIONAL|DELAYED|UNAVAILABLE)$")
    equipment_status: Optional[str] = Field(default=None, pattern="^(READY|MAINTENANCE|OFFLINE)$")
    staff_available_count: Optional[int] = Field(default=None, ge=0, le=100)
    operational_notes: Optional[str] = None
    is_active: Optional[bool] = None


class StaffAssignmentRequest(BaseModel):
    user_id: int
    centre_id: int
    designation: str = "Centre Operator"
    is_primary: bool = True


class CropCreateRequest(BaseModel):
    code: str = Field(..., min_length=2, max_length=32)
    name: str
    name_hi: str
    category: str = "CEREAL"
    msp_per_quintal: float = Field(..., gt=0)
    moisture_limit_pct: float = Field(default=14.0, gt=0, le=30)


class CropUpdateRequest(BaseModel):
    msp_per_quintal: Optional[float] = Field(default=None, gt=0)
    moisture_limit_pct: Optional[float] = Field(default=None, gt=0, le=30)
    is_active: Optional[bool] = None


class SeasonCreateRequest(BaseModel):
    name: str
    name_hi: str
    season_type: str = Field(..., pattern="^(RABI|KHARIF|ZAID)$")
    start_date: date
    end_date: date
    is_active: bool = True


class SlotCreateRequest(BaseModel):
    centre_id: int
    season_id: Optional[int] = None
    slot_date: date
    start_time: str
    end_time: str
    slot_label: str
    max_capacity: int = Field(default=10, ge=1, le=200)
    max_quantity_quintals: float = Field(default=300.0, ge=5, le=10000)


class SlotUpdateRequest(BaseModel):
    max_capacity: Optional[int] = Field(default=None, ge=1, le=200)
    max_quantity_quintals: Optional[float] = Field(default=None, ge=5, le=10000)
    is_active: Optional[bool] = None


class TemplateUpdateRequest(BaseModel):
    subject_en: str
    subject_hi: str
    body_en: str
    body_hi: str
    is_active: bool = True


class SettingUpdateRequest(BaseModel):
    key: str
    value: str
    description: Optional[str] = None


class AuditLogOut(BaseModel):
    id: int
    actor_id: Optional[int] = None
    actor_name: Optional[str] = None
    actor_role: Optional[str] = None
    action: str
    entity_type: str
    entity_id: Optional[str] = None
    centre_id: Optional[int] = None
    details_json: Optional[str] = None
    ip_address: Optional[str] = None
    created_at: datetime

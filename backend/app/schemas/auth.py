from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, field_validator


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    mobile_number: str = Field(..., min_length=10, max_length=15)
    email: Optional[str] = Field(default=None, max_length=160)
    password: str = Field(..., min_length=6, max_length=100)
    state: str = Field(..., min_length=2, max_length=80)
    district: str = Field(..., min_length=2, max_length=80)
    village: str = Field(..., min_length=2, max_length=120)
    preferred_language: str = Field(default="en", pattern="^(en|hi)$")
    land_area_acres: float = Field(default=2.5, ge=0.1, le=500.0)
    primary_crops: Optional[str] = Field(default="Wheat, Soybean", max_length=255)

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile(cls, v: str) -> str:
        digits = "".join(ch for ch in v if ch.isdigit())
        if len(digits) < 10 or len(digits) > 13:
            raise ValueError("Enter a valid 10-digit mobile number")
        return digits[-10:] if len(digits) >= 10 else digits

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        stripped = v.strip().lower()
        return stripped or None


class LoginRequest(BaseModel):
    identifier: str = Field(..., min_length=3, description="Mobile number or email")
    password: str = Field(..., min_length=4)


class RefreshRequest(BaseModel):
    refresh_token: str = Field(..., min_length=10)


class ForgotPasswordRequest(BaseModel):
    identifier: str = Field(..., min_length=3)


class ResetPasswordRequest(BaseModel):
    reset_token: str = Field(..., min_length=10)
    new_password: str = Field(..., min_length=6, max_length=100)


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    email: Optional[str] = Field(default=None, max_length=160)
    state: Optional[str] = Field(default=None, min_length=2, max_length=80)
    district: Optional[str] = Field(default=None, min_length=2, max_length=80)
    village: Optional[str] = Field(default=None, min_length=2, max_length=120)
    preferred_language: Optional[str] = Field(default=None, pattern="^(en|hi)$")
    land_area_acres: Optional[float] = Field(default=None, ge=0.1, le=500.0)
    primary_crops: Optional[str] = Field(default=None, max_length=255)
    bank_account_last4: Optional[str] = Field(default=None, min_length=4, max_length=4)
    ifsc_code: Optional[str] = Field(default=None, min_length=4, max_length=20)


class FarmerProfileOut(BaseModel):
    farmer_code: str
    land_area_acres: float
    primary_crops: Optional[str] = None
    bank_account_last4: Optional[str] = None
    ifsc_code: Optional[str] = None
    kyc_verification_status: str

    model_config = {"from_attributes": True}


class UserOut(BaseModel):
    id: int
    full_name: str
    mobile_number: str
    email: Optional[str] = None
    role: str
    state: str
    district: str
    village: str
    preferred_language: str
    is_active: bool
    assigned_centre_id: Optional[int] = None
    assigned_centre_name: Optional[str] = None
    farmer_profile: Optional[FarmerProfileOut] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserOut

from typing import Optional
import uuid

import jwt
from fastapi import APIRouter, Body, Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import bearer_scheme, get_client_ip, get_current_user
from app.core.redis_client import cache
from app.core.security import (
    create_access_token,
    create_refresh_token,
    create_reset_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.centres import CentreStaffAssignment
from app.models.users import FarmerProfile, User
from app.schemas.auth import (
    FarmerProfileOut,
    ForgotPasswordRequest,
    LoginRequest,
    ProfileUpdateRequest,
    RefreshRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenResponse,
    UserOut,
)
from app.services.audit_service import log_audit

router = APIRouter(prefix="/auth", tags=["Authentication"])


def serialize_user(db: Session, user: User) -> UserOut:
    assigned_centre_id = None
    assigned_centre_name = None
    if user.role in ("staff", "admin"):
        assignment = (
            db.query(CentreStaffAssignment)
            .filter(
                CentreStaffAssignment.user_id == user.id,
                CentreStaffAssignment.is_active.is_(True),
            )
            .order_by(CentreStaffAssignment.is_primary.desc())
            .first()
        )
        if assignment and assignment.centre:
            assigned_centre_id = assignment.centre_id
            assigned_centre_name = assignment.centre.name

    fp = None
    if user.farmer_profile:
        fp = FarmerProfileOut.model_validate(user.farmer_profile)

    return UserOut(
        id=user.id,
        full_name=user.full_name,
        mobile_number=user.mobile_number,
        email=user.email,
        role=user.role,
        state=user.state,
        district=user.district,
        village=user.village,
        preferred_language=user.preferred_language,
        is_active=user.is_active,
        assigned_centre_id=assigned_centre_id,
        assigned_centre_name=assigned_centre_name,
        farmer_profile=fp,
        created_at=user.created_at,
    )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_farmer(
    payload: RegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Public registration endpoint.
    Strictly creates 'farmer' accounts only; privileged roles cannot be self-assigned.
    """
    existing_mobile = (
        db.query(User).filter(User.mobile_number == payload.mobile_number).first()
    )
    if existing_mobile:
        raise HTTPException(status_code=409, detail="Mobile number is already registered.")

    if payload.email:
        existing_email = db.query(User).filter(User.email == payload.email).first()
        if existing_email:
            raise HTTPException(status_code=409, detail="Email address is already registered.")

    user = User(
        full_name=payload.full_name.strip(),
        mobile_number=payload.mobile_number,
        email=payload.email,
        password_hash=hash_password(payload.password),
        role="farmer",  # Enforced: public registration is farmer-only
        state=payload.state.strip(),
        district=payload.district.strip(),
        village=payload.village.strip(),
        preferred_language=payload.preferred_language,
        is_active=True,
    )
    db.add(user)
    db.flush()

    farmer_code = f"KS-FRM-{uuid.uuid4().hex[:6].upper()}"
    profile = FarmerProfile(
        user_id=user.id,
        farmer_code=farmer_code,
        land_area_acres=payload.land_area_acres,
        primary_crops=payload.primary_crops,
        kyc_verification_status="PENDING_AUTHORIZED_API",
        identity_integration_ref="Awaiting authorized state farmer registry integration",
    )
    db.add(profile)

    log_audit(
        db,
        actor_id=user.id,
        actor_role="farmer",
        action="USER_REGISTERED",
        entity_type="user",
        entity_id=str(user.id),
        details={"district": user.district, "role": "farmer"},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(user)

    access_token = create_access_token(user.id, user.role)
    refresh_token = create_refresh_token(user.id, user.role)

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=serialize_user(db, user),
    )


@router.post("/login", response_model=TokenResponse)
def login(
    payload: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    identifier = payload.identifier.strip()
    digits = "".join(ch for ch in identifier if ch.isdigit())
    lookup_mobile = digits[-10:] if len(digits) >= 10 else identifier

    user = (
        db.query(User)
        .filter(
            or_(
                User.mobile_number == lookup_mobile,
                User.email == identifier.lower(),
            )
        )
        .first()
    )
    if not user or not verify_password(payload.password, user.password_hash):
        log_audit(
            db,
            actor_id=user.id if user else None,
            actor_role=user.role if user else "anonymous",
            action="LOGIN_FAILED",
            entity_type="auth",
            details={"reason": "invalid_credentials"},
            ip_address=get_client_ip(request),
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid mobile/email or password.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated. Contact administrator.",
        )

    access_token = create_access_token(user.id, user.role)
    refresh_token = create_refresh_token(user.id, user.role)

    log_audit(
        db,
        actor_id=user.id,
        actor_role=user.role,
        action="LOGIN_SUCCESS",
        entity_type="auth",
        entity_id=str(user.id),
        ip_address=get_client_ip(request),
    )
    db.commit()

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=serialize_user(db, user),
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh_session(payload: RefreshRequest, db: Session = Depends(get_db)):
    try:
        claims = decode_token(payload.refresh_token)
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token.")

    if claims.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Invalid refresh token type.")

    jti = claims.get("jti")
    if jti and cache.is_jti_revoked(jti):
        raise HTTPException(status_code=401, detail="Refresh token has been revoked.")

    user = db.query(User).filter(User.id == int(claims["sub"])).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive.")

    if jti:
        cache.revoke_jti(jti)

    return TokenResponse(
        access_token=create_access_token(user.id, user.role),
        refresh_token=create_refresh_token(user.id, user.role),
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=serialize_user(db, user),
    )


@router.post("/logout")
def logout(
    request: Request,
    refresh_token: Optional[str] = Body(default=None, embed=True),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if credentials and credentials.credentials:
        try:
            claims = decode_token(credentials.credentials)
            if claims.get("jti"):
                cache.revoke_jti(claims["jti"])
        except jwt.PyJWTError:
            pass

    if refresh_token:
        try:
            r_claims = decode_token(refresh_token)
            if r_claims.get("jti"):
                cache.revoke_jti(r_claims["jti"])
        except jwt.PyJWTError:
            pass

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="LOGOUT",
        entity_type="auth",
        entity_id=str(current_user.id),
        ip_address=get_client_ip(request),
    )
    db.commit()
    return {"message": "Logged out successfully."}


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return serialize_user(db, current_user)


@router.patch("/me", response_model=UserOut)
def update_me(
    payload: ProfileUpdateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.email is not None:
        clean_email = payload.email.strip().lower() or None
        if clean_email and clean_email != current_user.email:
            dup = db.query(User).filter(User.email == clean_email, User.id != current_user.id).first()
            if dup:
                raise HTTPException(status_code=409, detail="Email already in use.")
        current_user.email = clean_email
    if payload.state is not None:
        current_user.state = payload.state.strip()
    if payload.district is not None:
        current_user.district = payload.district.strip()
    if payload.village is not None:
        current_user.village = payload.village.strip()
    if payload.preferred_language is not None:
        current_user.preferred_language = payload.preferred_language

    if current_user.farmer_profile:
        if payload.land_area_acres is not None:
            current_user.farmer_profile.land_area_acres = payload.land_area_acres
        if payload.primary_crops is not None:
            current_user.farmer_profile.primary_crops = payload.primary_crops
        if payload.bank_account_last4 is not None:
            current_user.farmer_profile.bank_account_last4 = payload.bank_account_last4
        if payload.ifsc_code is not None:
            current_user.farmer_profile.ifsc_code = payload.ifsc_code.upper()

    log_audit(
        db,
        actor_id=current_user.id,
        actor_role=current_user.role,
        action="PROFILE_UPDATED",
        entity_type="user",
        entity_id=str(current_user.id),
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(current_user)
    return serialize_user(db, current_user)


@router.post("/forgot-password")
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    identifier = payload.identifier.strip()
    digits = "".join(ch for ch in identifier if ch.isdigit())
    lookup_mobile = digits[-10:] if len(digits) >= 10 else identifier

    user = (
        db.query(User)
        .filter(
            or_(
                User.mobile_number == lookup_mobile,
                User.email == identifier.lower(),
            )
        )
        .first()
    )
    if not user:
        return {
            "message": "If an account matches that identifier, a password reset instruction has been issued.",
            "demo_reset_token": None,
        }

    reset_token = create_reset_token(user.id, user.role)
    log_audit(
        db,
        actor_id=user.id,
        actor_role=user.role,
        action="PASSWORD_RESET_REQUESTED",
        entity_type="auth",
        entity_id=str(user.id),
        ip_address=get_client_ip(request),
    )
    db.commit()

    response = {
        "message": "Password reset token generated (15-minute expiry).",
    }
    if settings.APP_ENV == "development" or settings.DEBUG:
        response["demo_reset_token"] = reset_token
    return response


@router.post("/reset-password")
def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    try:
        claims = decode_token(payload.reset_token)
    except jwt.PyJWTError:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token.")

    if claims.get("type") != "password_reset":
        raise HTTPException(status_code=400, detail="Invalid token type.")

    jti = claims.get("jti")
    if jti and cache.is_jti_revoked(jti):
        raise HTTPException(status_code=400, detail="Reset token already used.")

    user = db.query(User).filter(User.id == int(claims["sub"])).first()
    if not user:
        raise HTTPException(status_code=404, detail="Account not found.")

    user.password_hash = hash_password(payload.new_password)
    if jti:
        cache.revoke_jti(jti, ttl_seconds=3600)

    log_audit(
        db,
        actor_id=user.id,
        actor_role=user.role,
        action="PASSWORD_RESET_COMPLETED",
        entity_type="auth",
        entity_id=str(user.id),
        ip_address=get_client_ip(request),
    )
    db.commit()
    return {"message": "Password updated successfully. Please sign in with your new password."}

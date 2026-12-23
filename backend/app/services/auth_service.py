import hashlib
import logging
import secrets
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode

from fastapi import HTTPException, status

from app.core.config import settings
from app.core.messages import STATUS_MESSAGES
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User
from app.repositories.user_repository import UserRepository, user_repository
from app.schemas.auth import (
    AuthResponse,
    RegisterRequest,
    ResetPasswordRequest,
    ResetTokenStatusResponse,
    UserPublic,
)
from app.services.audit_service import audit_service
from app.services.email_service import email_service

logger = logging.getLogger(__name__)

GENERIC_RESET_REQUEST_MESSAGE = (
    "If an account exists for this email, a password reset link has been sent."
)
INVALID_RESET_TOKEN_MESSAGE = (
    "This password reset link is invalid or has expired. Please request a new one."
)


def _hash_reset_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.strip().encode("utf-8")).hexdigest()


def _build_reset_link(raw_token: str) -> str:
    base = (
        settings.mobile_reset_password_url
        or settings.password_reset_url
        or settings.frontend_reset_password_url
        or ""
    ).strip().rstrip("/")
    if not base:
        raise RuntimeError(
            "MOBILE_RESET_PASSWORD_URL is not configured. Set MOBILE_RESET_PASSWORD_URL in backend environment variables."
        )
    separator = "&" if "?" in base else "?"
    return f"{base}{separator}{urlencode({'token': raw_token})}"


def to_user_public(user: User) -> UserPublic:
    return UserPublic(
        id=user.id,
        email=user.email,
        role=user.role,
        status=user.status,
        full_name=user.full_name,
        business_name=user.business_name,
        mobile=user.mobile,
        rejection_reason=user.rejection_reason,
    )


class AuthService:
    def __init__(self, repository: UserRepository) -> None:
        self.repository = repository

    def register_customer(self, payload: RegisterRequest) -> UserPublic:
        if payload.password != payload.confirm_password:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Password and confirm password do not match.",
            )
        if self.repository.get_by_email(payload.email):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists.",
            )
        if self.repository.get_by_mobile(payload.mobile):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this mobile number already exists.",
            )

        user = User(
            email=payload.email.lower(),
            password_hash=hash_password(payload.password),
            role="customer",
            status="pending",
            full_name=payload.full_name,
            business_name=payload.business_name,
            mobile=payload.mobile,
            is_active=True,
        )
        created = self.repository.create(user)
        audit_service.log(
            action="customer.registered",
            module="customers",
            entity_type="customer",
            entity_id=created.id,
            entity_name=created.business_name or created.full_name,
            actor=created,
            new_values={
                "full_name": created.full_name,
                "business_name": created.business_name,
                "email": created.email,
                "mobile": created.mobile,
                "status": created.status,
            },
        )
        return to_user_public(created)

    def login(self, identifier: str, password: str) -> AuthResponse:
        user = self.repository.get_by_email(identifier)
        if user is None:
            digits = "".join(ch for ch in identifier if ch.isdigit())
            if digits:
                user = self.repository.get_by_mobile(digits)

        if user is None or not verify_password(password, user.password_hash):
            audit_service.log(
                action="auth.login_failed",
                module="auth",
                entity_type="user",
                entity_id=user.id if user is not None else None,
                entity_name=(user.full_name or user.email) if user is not None else identifier.strip()[:120],
                actor_user_id=user.id if user is not None else None,
                actor_name=(user.full_name or user.email) if user is not None else identifier.strip()[:120],
                actor_role=user.role if user is not None else "anonymous",
                result="failure",
                metadata={"reason": "invalid_credentials"},
            )
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )

        if user.role == "customer" and user.status != "approved":
            audit_service.log(
                action="auth.login_failed",
                module="auth",
                entity_type="user",
                entity_id=user.id,
                entity_name=user.business_name or user.full_name or user.email,
                actor=user,
                result="failure",
                metadata={"reason": f"account_{user.status}"},
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": f"ACCOUNT_{user.status.upper()}",
                    "message": STATUS_MESSAGES[user.status],
                    "status": user.status,
                    "business_name": user.business_name,
                },
            )

        if user.role == "customer" and not user.is_active:
            audit_service.log(
                action="auth.login_failed",
                module="auth",
                entity_type="user",
                entity_id=user.id,
                entity_name=user.business_name or user.full_name or user.email,
                actor=user,
                result="failure",
                metadata={"reason": "account_blocked"},
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "ACCOUNT_BLOCKED",
                    "message": STATUS_MESSAGES["blocked"],
                    "status": "blocked",
                    "business_name": user.business_name,
                },
            )

        if user.role in {"admin", "accounts", "sales"} and (user.status != "approved" or not user.is_active):
            audit_service.log(
                action="auth.login_failed",
                module="auth",
                entity_type="user",
                entity_id=user.id,
                entity_name=user.full_name or user.email,
                actor=user,
                result="failure",
                metadata={"reason": "staff_account_inactive"},
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This staff account is not active.",
            )

        audit_service.log(
            action="auth.login",
            module="auth",
            entity_type="user",
            entity_id=user.id,
            entity_name=user.full_name or user.email,
            actor=user,
            result="success",
        )
        return AuthResponse(
            access_token=create_access_token(user.id, user.role),
            user=to_user_public(user),
        )

    def logout(self, user: User) -> None:
        audit_service.log(
            action="auth.logout",
            module="auth",
            entity_type="user",
            entity_id=user.id,
            entity_name=user.full_name or user.email,
            actor=user,
            result="success",
        )

    def forgot_password(self, email: str) -> str:
        user = self.repository.get_by_email(email)
        if user is not None:
            raw_token = secrets.token_urlsafe(32)
            token_hash = _hash_reset_token(raw_token)
            expire_minutes = max(5, int(settings.password_reset_expire_minutes or 60))
            expires_at = datetime.now(timezone.utc) + timedelta(minutes=expire_minutes)
            self.repository.store_reset_token(user.email, token_hash, expires_at=expires_at)

            reset_url = _build_reset_link(raw_token)
            try:
                email_service.send_password_reset_email(
                    to_email=user.email,
                    full_name=user.full_name or user.business_name or user.email,
                    reset_url=reset_url,
                    expire_minutes=expire_minutes,
                )
                audit_service.log(
                    action="auth.password_reset_requested",
                    module="auth",
                    entity_type="user",
                    entity_id=user.id,
                    entity_name=user.full_name or user.email,
                    actor=user,
                    result="success",
                )
            except Exception:
                logger.exception("Failed to send password reset email for user_id=%s", user.id)
                audit_service.log(
                    action="auth.password_reset_requested",
                    module="auth",
                    entity_type="user",
                    entity_id=user.id,
                    entity_name=user.full_name or user.email,
                    actor=user,
                    result="failure",
                    metadata={"reason": "email_delivery_failed"},
                )
        return GENERIC_RESET_REQUEST_MESSAGE

    def validate_reset_token(self, raw_token: str) -> ResetTokenStatusResponse:
        if not raw_token or len(raw_token.strip()) < 16:
            return ResetTokenStatusResponse(valid=False, message=INVALID_RESET_TOKEN_MESSAGE)
        match = self.repository.get_by_reset_token_hash(_hash_reset_token(raw_token))
        if match is None:
            return ResetTokenStatusResponse(valid=False, message=INVALID_RESET_TOKEN_MESSAGE)
        _, expires_at = match
        if expires_at is None or expires_at <= datetime.now(timezone.utc):
            return ResetTokenStatusResponse(valid=False, message=INVALID_RESET_TOKEN_MESSAGE)
        return ResetTokenStatusResponse(valid=True, message="Token is valid.")

    def reset_password(self, payload: ResetPasswordRequest) -> str:
        if payload.new_password != payload.confirm_password:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="New password and confirm password do not match.",
            )
        token_hash = _hash_reset_token(payload.token)
        match = self.repository.get_by_reset_token_hash(token_hash)
        if match is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=INVALID_RESET_TOKEN_MESSAGE,
            )
        user, expires_at = match
        if expires_at is None or expires_at <= datetime.now(timezone.utc):
            # Invalidate expired token so it cannot be retried
            self.repository.store_reset_token(user.email, "", expires_at=None)
            self.repository.complete_password_reset(user.id, user.password_hash)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=INVALID_RESET_TOKEN_MESSAGE,
            )

        self.repository.complete_password_reset(user.id, hash_password(payload.new_password))
        audit_service.log(
            action="auth.password_reset_completed",
            module="auth",
            entity_type="user",
            entity_id=user.id,
            entity_name=user.full_name or user.email,
            actor=user,
            result="success",
        )
        return "Your password has been reset successfully. You can now sign in with your new password."


auth_service = AuthService(user_repository)

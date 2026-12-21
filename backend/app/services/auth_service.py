from uuid import uuid4

from fastapi import HTTPException, status

from app.core.messages import STATUS_MESSAGES
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User
from app.repositories.user_repository import UserRepository, user_repository
from app.schemas.auth import AuthResponse, RegisterRequest, UserPublic
from app.services.audit_service import audit_service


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
            token = uuid4().hex
            self.repository.store_reset_token(user.email, token)
        return "If an account exists for this email, password recovery instructions have been recorded."


auth_service = AuthService(user_repository)

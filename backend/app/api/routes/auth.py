from fastapi import APIRouter, Depends, Query

from app.core.deps import get_current_user
from app.models.user import User
from app.schemas.auth import (
    AuthResponse,
    ForgotPasswordRequest,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    ResetPasswordRequest,
    ResetTokenStatusResponse,
    UserPublic,
)
from app.services.auth_service import auth_service, to_user_public

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserPublic, status_code=201)
def register(payload: RegisterRequest) -> UserPublic:
    return auth_service.register_customer(payload)


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest) -> AuthResponse:
    return auth_service.login(payload.identifier, payload.password)


@router.get("/me", response_model=UserPublic)
def me(user: User = Depends(get_current_user)) -> UserPublic:
    return to_user_public(user)


@router.post("/logout", response_model=MessageResponse)
def logout(user: User = Depends(get_current_user)) -> MessageResponse:
    auth_service.logout(user)
    return MessageResponse(message="Signed out successfully.")


@router.post("/forgot-password", response_model=MessageResponse)
def forgot_password(payload: ForgotPasswordRequest) -> MessageResponse:
    return MessageResponse(message=auth_service.forgot_password(payload.email))


@router.get("/reset-password/validate", response_model=ResetTokenStatusResponse)
def validate_reset_token(token: str = Query(default="")) -> ResetTokenStatusResponse:
    return auth_service.validate_reset_token(token)


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(payload: ResetPasswordRequest) -> MessageResponse:
    return MessageResponse(message=auth_service.reset_password(payload))

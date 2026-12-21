from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import ExpiredSignatureError, InvalidTokenError

from app.core.messages import STATUS_MESSAGES
from app.core.request_context import get_request_context
from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.user import User
from app.repositories.user_repository import user_repository
from app.services.audit_service import audit_service

__all__ = ["bearer_scheme", "get_current_user", "get_db", "require_roles"]

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> User:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )
    try:
        payload = decode_access_token(credentials.credentials)
    except ExpiredSignatureError as exc:
        ctx = get_request_context()
        audit_service.log(
            action="auth.session_expired",
            module="auth",
            entity_type="session",
            entity_name=ctx.path or "API Session",
            actor_name="Expired Session",
            actor_role="anonymous",
            result="failure",
            metadata={"path": ctx.path, "method": ctx.method},
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token.",
        ) from exc
    except InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token.",
        ) from exc

    user = user_repository.get_by_id(str(payload.get("sub", "")))
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token.",
        )
    if user.role == "customer" and user.status != "approved":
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
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This staff account is not active.",
        )
    return user


def require_roles(*roles: str):
    def dependency(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            ctx = get_request_context()
            audit_service.log(
                action="security.permission_denied",
                module="security",
                entity_type="endpoint",
                entity_name=f"{ctx.method} {ctx.path}".strip() or "Restricted endpoint",
                actor=user,
                result="failure",
                metadata={
                    "required_roles": list(roles),
                    "path": ctx.path,
                    "method": ctx.method,
                },
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action.",
            )
        if user.role == "customer" and user.status != "approved":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is not approved.",
            )
        return user

    return dependency

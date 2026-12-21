from fastapi import APIRouter, Depends

from app.core.deps import require_roles
from app.models.user import User
from app.schemas.auth import UserPublic
from app.services.auth_service import to_user_public

router = APIRouter(prefix="/customers", tags=["customers"])


@router.get("/me", response_model=UserPublic)
def customer_profile(user: User = Depends(require_roles("customer"))) -> UserPublic:
    return to_user_public(user)

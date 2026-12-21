from fastapi import APIRouter, Depends, Query

from app.core.deps import require_roles
from app.models.user import User
from app.schemas.catalog import AnalyticsResponse, DashboardResponse
from app.services.catalog_service import catalog_service

router = APIRouter(tags=["analytics"])


@router.get("/dashboard", response_model=DashboardResponse)
def dashboard(
    days: int = Query(default=30, ge=0, le=365),
    user: User = Depends(require_roles("admin", "accounts", "sales")),
) -> DashboardResponse:
    return catalog_service.dashboard(user, days=days)


@router.get("/analytics", response_model=AnalyticsResponse)
def analytics(user: User = Depends(require_roles("admin", "accounts"))) -> AnalyticsResponse:
    return catalog_service.analytics(user)

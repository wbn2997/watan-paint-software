from fastapi import APIRouter, Depends, Query

from app.core.deps import require_roles
from app.models.user import User
from app.schemas.brand import BrandListResponse, BrandPublic, BrandWrite
from app.services.brand_service import brand_service

router = APIRouter(prefix="/brands", tags=["brands"])


@router.get("", response_model=BrandListResponse)
def list_brands(
    search: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    active_only: bool = Query(default=False),
    _: User = Depends(require_roles("admin", "accounts", "sales")),
) -> BrandListResponse:
    return brand_service.list_brands(
        search=search,
        status_filter=status_filter,
        active_only=active_only,
    )


@router.get("/{brand_id}", response_model=BrandPublic)
def get_brand(
    brand_id: str,
    _: User = Depends(require_roles("admin", "accounts", "sales")),
) -> BrandPublic:
    return brand_service.get_brand(brand_id)


@router.post("", response_model=BrandPublic, status_code=201)
def create_brand(
    payload: BrandWrite,
    user: User = Depends(require_roles("admin")),
) -> BrandPublic:
    return brand_service.create_brand(payload, user)


@router.put("/{brand_id}", response_model=BrandPublic)
def update_brand(
    brand_id: str,
    payload: BrandWrite,
    user: User = Depends(require_roles("admin")),
) -> BrandPublic:
    return brand_service.update_brand(brand_id, payload, user)


@router.delete("/{brand_id}", status_code=204)
def delete_brand(
    brand_id: str,
    user: User = Depends(require_roles("admin")),
) -> None:
    brand_service.delete_brand(brand_id, user)

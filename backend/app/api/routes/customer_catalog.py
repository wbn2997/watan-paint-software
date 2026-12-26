from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response

from app.core.deps import require_roles
from app.models.user import User
from app.schemas.catalog import (
    CustomerCustomMixListResponse,
    CustomerCustomMixPublic,
    CustomerCustomMixWrite,
    CustomerTinterListResponse,
)
from app.schemas.customer_catalog import (
    ClearHistoryResponse,
    CustomerDashboardResponse,
    CustomerFormulaResponse,
    FavoriteResponse,
    FavoriteTinterResponse,
    HistoryListResponse,
    ScaleFormulaRequest,
    ShadeListResponse,
)
from app.services.catalog_service import catalog_service
from app.services.customer_catalog_service import customer_catalog_service

router = APIRouter(prefix="/customer", tags=["customer-catalog"])


@router.get("/dashboard", response_model=CustomerDashboardResponse)
def customer_dashboard(user: User = Depends(require_roles("customer"))) -> CustomerDashboardResponse:
    return customer_catalog_service.dashboard(user)


@router.get("/tinters", response_model=CustomerTinterListResponse)
def list_customer_tinters(
    search: str | None = Query(default=None),
    unit: str | None = Query(default=None),
    system_type: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=1000),
    user: User = Depends(require_roles("customer")),
) -> CustomerTinterListResponse:
    return catalog_service.list_customer_tinters(
        search=search,
        unit=unit,
        system_type=system_type,
        favorite_tinter_ids=customer_catalog_service._favorite_tinter_ids(user.id),
        page=page,
        page_size=page_size,
    )


@router.get("/shades", response_model=ShadeListResponse)
def search_shades(
    search: str | None = Query(default=None),
    brand: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=1000),
    user: User = Depends(require_roles("customer")),
) -> ShadeListResponse:
    return customer_catalog_service.search_shades(
        user,
        search=search,
        brand=brand,
        page=page,
        page_size=page_size,
    )


@router.get("/formulas/{formula_id}", response_model=CustomerFormulaResponse)
def get_customer_formula(
    formula_id: str,
    target_volume: float | None = Query(default=None, gt=0, le=100),
    user: User = Depends(require_roles("customer")),
) -> CustomerFormulaResponse:
    return customer_catalog_service.get_formula(user, formula_id, target_volume=target_volume)


@router.post("/formulas/{formula_id}/scale", response_model=CustomerFormulaResponse)
def scale_customer_formula(
    formula_id: str,
    payload: ScaleFormulaRequest,
    user: User = Depends(require_roles("customer")),
) -> CustomerFormulaResponse:
    return customer_catalog_service.scale_formula(user, formula_id, payload.target_volume)


@router.get("/formulas/{formula_id}/pdf")
def download_customer_formula_pdf(
    formula_id: str,
    target_volume: float | None = Query(default=None, gt=0, le=100),
    user: User = Depends(require_roles("customer")),
) -> Response:
    pdf, filename = customer_catalog_service.download_pdf(user, formula_id, target_volume=target_volume)
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.get("/favorites", response_model=ShadeListResponse)
def list_favorites(user: User = Depends(require_roles("customer"))) -> ShadeListResponse:
    return customer_catalog_service.list_favorites(user)


@router.post("/favorites/{formula_id}", response_model=FavoriteResponse)
def add_favorite(
    formula_id: str,
    user: User = Depends(require_roles("customer")),
) -> FavoriteResponse:
    return customer_catalog_service.set_favorite(user, formula_id, True)


@router.delete("/favorites/{formula_id}", response_model=FavoriteResponse)
def remove_favorite(
    formula_id: str,
    user: User = Depends(require_roles("customer")),
) -> FavoriteResponse:
    return customer_catalog_service.set_favorite(user, formula_id, False)


@router.get("/favorite-tinters", response_model=CustomerTinterListResponse)
def list_favorite_tinters(
    search: str | None = Query(default=None),
    system_type: str | None = Query(default=None),
    user: User = Depends(require_roles("customer")),
) -> CustomerTinterListResponse:
    return customer_catalog_service.list_favorite_tinters(
        user,
        search=search,
        system_type=system_type,
    )


@router.post("/favorite-tinters/{tinter_id}", response_model=FavoriteTinterResponse)
def add_favorite_tinter(
    tinter_id: str,
    user: User = Depends(require_roles("customer")),
) -> FavoriteTinterResponse:
    return customer_catalog_service.set_favorite_tinter(user, tinter_id, True)


@router.delete("/favorite-tinters/{tinter_id}", response_model=FavoriteTinterResponse)
def remove_favorite_tinter(
    tinter_id: str,
    user: User = Depends(require_roles("customer")),
) -> FavoriteTinterResponse:
    return customer_catalog_service.set_favorite_tinter(user, tinter_id, False)


@router.get("/history", response_model=HistoryListResponse)
def list_history(user: User = Depends(require_roles("customer"))) -> HistoryListResponse:
    return customer_catalog_service.list_history(user)


@router.delete("/history", response_model=ClearHistoryResponse)
def clear_history(user: User = Depends(require_roles("customer"))) -> ClearHistoryResponse:
    return customer_catalog_service.clear_history(user)


@router.get("/custom-mixes", response_model=CustomerCustomMixListResponse)
def list_custom_mixes(user: User = Depends(require_roles("customer"))) -> CustomerCustomMixListResponse:
    return customer_catalog_service.list_custom_mixes(user)


@router.post("/custom-mixes", response_model=CustomerCustomMixPublic, status_code=201)
def create_custom_mix(
    payload: CustomerCustomMixWrite,
    user: User = Depends(require_roles("customer")),
) -> CustomerCustomMixPublic:
    return customer_catalog_service.save_custom_mix(user, payload)


@router.get("/custom-mixes/{mix_id}/pdf")
def download_custom_mix_pdf(
    mix_id: str,
    user: User = Depends(require_roles("customer")),
) -> Response:
    pdf, filename = customer_catalog_service.download_custom_mix_pdf(user, mix_id)
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.get("/custom-mixes/{mix_id}", response_model=CustomerCustomMixPublic)
def get_custom_mix(
    mix_id: str,
    user: User = Depends(require_roles("customer")),
) -> CustomerCustomMixPublic:
    return customer_catalog_service.get_custom_mix(user, mix_id)


@router.put("/custom-mixes/{mix_id}", response_model=CustomerCustomMixPublic)
def update_custom_mix(
    mix_id: str,
    payload: CustomerCustomMixWrite,
    user: User = Depends(require_roles("customer")),
) -> CustomerCustomMixPublic:
    return customer_catalog_service.save_custom_mix(user, payload, mix_id)


@router.delete("/custom-mixes/{mix_id}", status_code=204)
def delete_custom_mix(
    mix_id: str,
    user: User = Depends(require_roles("customer")),
) -> None:
    customer_catalog_service.delete_custom_mix(user, mix_id)


@router.post("/custom-mixes/{mix_id}/favorite", response_model=CustomerCustomMixPublic)
def favorite_custom_mix(
    mix_id: str,
    user: User = Depends(require_roles("customer")),
) -> CustomerCustomMixPublic:
    return customer_catalog_service.set_custom_mix_favorite(user, mix_id, True)


@router.delete("/custom-mixes/{mix_id}/favorite", response_model=CustomerCustomMixPublic)
def unfavorite_custom_mix(
    mix_id: str,
    user: User = Depends(require_roles("customer")),
) -> CustomerCustomMixPublic:
    return customer_catalog_service.set_custom_mix_favorite(user, mix_id, False)

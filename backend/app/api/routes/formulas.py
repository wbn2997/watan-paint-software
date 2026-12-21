from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response

from app.core.deps import require_roles
from app.models.user import User
from app.schemas.catalog import FormulaListResponse, FormulaPublic, FormulaWrite
from app.services.catalog_service import catalog_service

router = APIRouter(prefix="/formulas", tags=["formulas"])


@router.get("", response_model=FormulaListResponse)
def list_formulas(
    search: str | None = Query(default=None),
    brand: str | None = Query(default=None),
    system_type: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    sort_by: str = Query(default="updated_at"),
    sort_dir: str = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(require_roles("admin", "accounts", "sales")),
) -> FormulaListResponse:
    return catalog_service.list_formulas(
        user,
        search=search,
        brand=brand,
        system_type=system_type,
        status_filter=status_filter,
        sort_by=sort_by,
        sort_dir=sort_dir,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=FormulaPublic, status_code=201)
def create_formula(
    payload: FormulaWrite,
    user: User = Depends(require_roles("admin")),
) -> FormulaPublic:
    return catalog_service.create_formula(payload, user)


@router.get("/{formula_id}", response_model=FormulaPublic)
def get_formula(
    formula_id: str,
    user: User = Depends(require_roles("admin", "accounts", "sales")),
) -> FormulaPublic:
    return catalog_service.get_formula(formula_id, user)


@router.put("/{formula_id}", response_model=FormulaPublic)
def update_formula(
    formula_id: str,
    payload: FormulaWrite,
    user: User = Depends(require_roles("admin")),
) -> FormulaPublic:
    return catalog_service.update_formula(formula_id, payload, user)


@router.post("/{formula_id}/duplicate", response_model=FormulaPublic, status_code=201)
def duplicate_formula(
    formula_id: str,
    user: User = Depends(require_roles("admin")),
) -> FormulaPublic:
    return catalog_service.duplicate_formula(formula_id, user)


@router.delete("/{formula_id}", status_code=204)
def delete_formula(
    formula_id: str,
    user: User = Depends(require_roles("admin")),
) -> None:
    catalog_service.delete_formula(formula_id, user)


@router.get("/{formula_id}/versions", response_model=list[FormulaPublic])
def formula_versions(
    formula_id: str,
    user: User = Depends(require_roles("admin", "accounts", "sales")),
) -> list[FormulaPublic]:
    return catalog_service.version_history(formula_id, user)


@router.get("/{formula_id}/pdf")
def download_formula_pdf(
    formula_id: str,
    user: User = Depends(require_roles("admin", "accounts", "sales")),
) -> Response:
    pdf, filename = catalog_service.download_formula_pdf(formula_id, user)
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )

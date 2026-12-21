from fastapi import APIRouter, Depends, File, Query, UploadFile
from fastapi.responses import PlainTextResponse

from app.core.deps import require_roles
from app.models.user import User
from app.schemas.catalog import TinterImportRequest, TinterImportResult, TinterListResponse, TinterPublic, TinterWrite
from app.services.catalog_service import catalog_service

router = APIRouter(prefix="/tinters", tags=["tinters"])


@router.get("", response_model=TinterListResponse)
def list_tinters(
    search: str | None = Query(default=None),
    brand: str | None = Query(default=None),
    category: str | None = Query(default=None),
    unit: str | None = Query(default=None),
    system_type: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    sort_by: str = Query(default="code"),
    sort_dir: str = Query(default="asc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=200),
    active_only: bool = Query(default=False),
    user: User = Depends(require_roles("admin", "accounts", "sales")),
) -> TinterListResponse:
    return catalog_service.list_tinters(
        user,
        search=search,
        brand=brand,
        category=category,
        unit=unit,
        system_type=system_type,
        status_filter=status_filter,
        sort_by=sort_by,
        sort_dir=sort_dir,
        page=page,
        page_size=page_size,
        active_only=active_only,
    )


@router.get("/export")
def export_tinters(user: User = Depends(require_roles("admin", "accounts", "sales"))) -> PlainTextResponse:
    csv_text = catalog_service.export_tinters_csv(user)
    return PlainTextResponse(
        csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=watan-tinters.csv"},
    )


@router.post("/import", response_model=TinterImportResult)
def import_tinters_json(
    payload: TinterImportRequest,
    dry_run: bool = Query(default=False),
    user: User = Depends(require_roles("admin")),
) -> TinterImportResult:
    return catalog_service.import_tinters(payload.csv_text, user, dry_run=dry_run)


@router.post("/import-file", response_model=TinterImportResult)
async def import_tinters_file(
    file: UploadFile = File(...),
    dry_run: bool = Query(default=False),
    user: User = Depends(require_roles("admin")),
) -> TinterImportResult:
    content = await file.read()
    return catalog_service.import_tinters_from_bytes(
        file.filename or "upload.csv",
        content,
        user,
        dry_run=dry_run,
    )


@router.post("", response_model=TinterPublic, status_code=201)
def create_tinter(
    payload: TinterWrite,
    user: User = Depends(require_roles("admin")),
) -> TinterPublic:
    return catalog_service.create_tinter(payload, user)


@router.get("/{tinter_id}", response_model=TinterPublic)
def get_tinter(
    tinter_id: str,
    user: User = Depends(require_roles("admin", "accounts", "sales")),
) -> TinterPublic:
    return catalog_service.get_tinter(tinter_id, user)


@router.put("/{tinter_id}", response_model=TinterPublic)
def update_tinter(
    tinter_id: str,
    payload: TinterWrite,
    user: User = Depends(require_roles("admin")),
) -> TinterPublic:
    return catalog_service.update_tinter(tinter_id, payload, user)


@router.delete("/{tinter_id}", status_code=204)
def delete_tinter(
    tinter_id: str,
    user: User = Depends(require_roles("admin")),
) -> None:
    catalog_service.delete_tinter(tinter_id, user)

from datetime import datetime

from fastapi import APIRouter, Depends, Query
from fastapi.responses import PlainTextResponse

from app.core.deps import require_roles
from app.models.user import User
from app.schemas.audit import AuditLogListResponse, AuditLogPublic
from app.services.audit_service import audit_service

router = APIRouter(prefix="/audit-logs", tags=["audit"])


@router.get("", response_model=AuditLogListResponse)
def list_audit_logs(
    search: str | None = Query(default=None),
    date_from: datetime | None = Query(default=None),
    date_to: datetime | None = Query(default=None),
    actor_user_id: str | None = Query(default=None),
    role: str | None = Query(default=None),
    module: str | None = Query(default=None),
    action: str | None = Query(default=None),
    result: str | None = Query(default=None),
    sort_dir: str = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    _: User = Depends(require_roles("admin")),
) -> AuditLogListResponse:
    return audit_service.list_logs(
        search=search,
        date_from=date_from,
        date_to=date_to,
        actor_user_id=actor_user_id,
        role=role,
        module=module,
        action=action,
        result=result,
        sort_dir=sort_dir,
        page=page,
        page_size=page_size,
    )


@router.get("/export")
def export_audit_logs(
    search: str | None = Query(default=None),
    date_from: datetime | None = Query(default=None),
    date_to: datetime | None = Query(default=None),
    actor_user_id: str | None = Query(default=None),
    role: str | None = Query(default=None),
    module: str | None = Query(default=None),
    action: str | None = Query(default=None),
    result: str | None = Query(default=None),
    sort_dir: str = Query(default="desc"),
    user: User = Depends(require_roles("admin")),
) -> PlainTextResponse:
    csv_text = audit_service.export_csv(
        search=search,
        date_from=date_from,
        date_to=date_to,
        actor_user_id=actor_user_id,
        role=role,
        module=module,
        action=action,
        result=result,
        sort_dir=sort_dir,
    )
    audit_service.log(
        action="audit.exported",
        module="audit",
        entity_type="audit_export",
        entity_name="Audit Trail CSV Export",
        actor=user,
        metadata={
            "module_filter": module,
            "action_filter": action,
            "role_filter": role,
            "result_filter": result,
        },
    )
    return PlainTextResponse(
        csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=watan-audit-trail.csv"},
    )


@router.get("/{event_id}", response_model=AuditLogPublic)
def get_audit_log(
    event_id: str,
    _: User = Depends(require_roles("admin")),
) -> AuditLogPublic:
    return audit_service.get_log(event_id)

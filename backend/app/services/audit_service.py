import csv
import io
import json
import logging
from datetime import datetime
from typing import Any

from fastapi import HTTPException, status

from app.core.request_context import get_request_context
from app.models.audit import AuditLogRecord
from app.models.user import User
from app.repositories.audit_repository import AuditRepository, audit_repository
from app.schemas.audit import (
    AuditActorOption,
    AuditLogFilterOptions,
    AuditLogListResponse,
    AuditLogPublic,
)

logger = logging.getLogger(__name__)

SENSITIVE_KEYS = {
    "password",
    "password_hash",
    "confirm_password",
    "new_password",
    "temporary_password",
    "token",
    "access_token",
    "refresh_token",
    "reset_token",
    "secret",
    "secret_key",
    "authorization",
    "cookie",
    "api_key",
    "credentials",
}


def sanitize_payload(value: Any) -> Any:
    """Recursively strip sensitive keys so secrets are never written to audit logs."""
    if value is None:
        return None
    if isinstance(value, dict):
        cleaned: dict[str, Any] = {}
        for key, item in value.items():
            key_str = str(key)
            if key_str.lower() in SENSITIVE_KEYS or any(
                frag in key_str.lower() for frag in ("password", "secret", "token", "authorization")
            ):
                continue
            cleaned[key_str] = sanitize_payload(item)
        return cleaned
    if isinstance(value, (list, tuple)):
        return [sanitize_payload(item) for item in value]
    if isinstance(value, datetime):
        return value.isoformat()
    if isinstance(value, (str, int, float, bool)):
        return value
    return str(value)


def to_audit_public(record: AuditLogRecord) -> AuditLogPublic:
    return AuditLogPublic(
        id=str(record.id),
        actor_user_id=str(record.actor_user_id) if record.actor_user_id else None,
        actor_name=record.actor_name,
        actor_role=record.actor_role,
        action=record.action,
        module=record.module,
        entity_type=record.entity_type,
        entity_id=record.entity_id,
        entity_name=record.entity_name,
        previous_values=record.previous_values,
        new_values=record.new_values,
        result=record.result,
        ip_address=record.ip_address,
        request_id=record.request_id,
        metadata=record.metadata_json,
        created_at=record.created_at,
    )


def _csv_safe(value: Any) -> str:
    text = "" if value is None else str(value)
    if text and text[0] in ("=", "+", "-", "@"):
        return f"'{text}"
    return text


class AuditService:
    def __init__(self, repository: AuditRepository) -> None:
        self.repository = repository

    def log(
        self,
        *,
        action: str,
        module: str,
        entity_type: str = "",
        entity_id: str | None = None,
        entity_name: str = "",
        actor: User | None = None,
        actor_user_id: str | None = None,
        actor_name: str | None = None,
        actor_role: str | None = None,
        previous_values: dict[str, Any] | None = None,
        new_values: dict[str, Any] | None = None,
        result: str = "success",
        metadata: dict[str, Any] | None = None,
    ) -> AuditLogPublic | None:
        ctx = get_request_context()
        resolved_uid = actor.id if actor is not None else actor_user_id
        resolved_name = (
            (actor.full_name or actor.email)
            if actor is not None
            else (actor_name or "System")
        )
        resolved_role = actor.role if actor is not None else (actor_role or "system")
        safe_before = sanitize_payload(previous_values) if previous_values is not None else None
        safe_after = sanitize_payload(new_values) if new_values is not None else None
        safe_meta = sanitize_payload(metadata) if metadata is not None else None
        try:
            record = self.repository.append(
                actor_user_id=resolved_uid,
                actor_name=resolved_name,
                actor_role=resolved_role,
                action=action,
                module=module,
                entity_type=entity_type,
                entity_id=entity_id,
                entity_name=entity_name,
                previous_values=safe_before,
                new_values=safe_after,
                result=result,
                ip_address=ctx.ip_address,
                request_id=ctx.request_id or None,
                metadata_json=safe_meta,
            )
            return to_audit_public(record)
        except Exception as exc:  # pragma: no cover - never crash caller if audit DB unavailable
            logger.exception("Failed to write audit log for %s/%s: %s", module, action, exc)
            return None

    def get_log(self, event_id: str) -> AuditLogPublic:
        record = self.repository.get_by_id(event_id)
        if record is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Audit log record not found.",
            )
        return to_audit_public(record)

    def list_logs(
        self,
        *,
        search: str | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        actor_user_id: str | None = None,
        role: str | None = None,
        module: str | None = None,
        action: str | None = None,
        result: str | None = None,
        sort_dir: str = "desc",
        page: int = 1,
        page_size: int = 25,
    ) -> AuditLogListResponse:
        rows, total = self.repository.list_logs(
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
        raw_options = self.repository.filter_options()
        filters = AuditLogFilterOptions(
            modules=raw_options["modules"],
            actions=raw_options["actions"],
            roles=raw_options["roles"],
            users=[AuditActorOption(**item) for item in raw_options["users"]],
        )
        return AuditLogListResponse(
            items=[to_audit_public(row) for row in rows],
            total=total,
            page=page,
            page_size=page_size,
            filters=filters,
        )

    def export_csv(
        self,
        *,
        search: str | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        actor_user_id: str | None = None,
        role: str | None = None,
        module: str | None = None,
        action: str | None = None,
        result: str | None = None,
        sort_dir: str = "desc",
        limit: int = 5000,
    ) -> str:
        rows, _ = self.repository.list_logs(
            search=search,
            date_from=date_from,
            date_to=date_to,
            actor_user_id=actor_user_id,
            role=role,
            module=module,
            action=action,
            result=result,
            sort_dir=sort_dir,
            page=1,
            page_size=limit,
        )
        buffer = io.StringIO()
        writer = csv.writer(buffer)
        writer.writerow(
            [
                "Timestamp (UTC)",
                "Event ID",
                "User",
                "Role",
                "Module",
                "Action",
                "Entity Type",
                "Entity ID",
                "Entity Name",
                "Result",
                "IP Address",
                "Request ID",
                "Previous Values",
                "New Values",
                "Metadata",
            ]
        )
        for row in rows:
            writer.writerow(
                [
                    row.created_at.isoformat(),
                    str(row.id),
                    _csv_safe(row.actor_name),
                    _csv_safe(row.actor_role),
                    _csv_safe(row.module),
                    _csv_safe(row.action),
                    _csv_safe(row.entity_type),
                    _csv_safe(row.entity_id or ""),
                    _csv_safe(row.entity_name),
                    _csv_safe(row.result),
                    _csv_safe(row.ip_address or ""),
                    _csv_safe(row.request_id or ""),
                    _csv_safe(json.dumps(sanitize_payload(row.previous_values)) if row.previous_values else ""),
                    _csv_safe(json.dumps(sanitize_payload(row.new_values)) if row.new_values else ""),
                    _csv_safe(json.dumps(sanitize_payload(row.metadata_json)) if row.metadata_json else ""),
                ]
            )
        return buffer.getvalue()

    def recent_activity(
        self,
        *,
        limit: int = 12,
        modules: tuple[str, ...] | None = None,
        since: datetime | None = None,
    ) -> list[AuditLogPublic]:
        rows = self.repository.list_recent(limit=limit, modules=modules, since=since)
        return [to_audit_public(row) for row in rows]


audit_service = AuditService(audit_repository)

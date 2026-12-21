import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import func, or_, select

from app.models.audit import AuditLogRecord
from app.repositories.user_repository import session_scope


def _parse_uuid(value: str | None) -> uuid.UUID | None:
    if not value:
        return None
    try:
        return uuid.UUID(str(value))
    except (TypeError, ValueError):
        return None


class AuditRepository:
    """Append-only PostgreSQL repository for audit_logs.

    Intentionally exposes no update or delete methods.
    """

    def append(
        self,
        *,
        actor_user_id: str | None,
        actor_name: str,
        actor_role: str,
        action: str,
        module: str,
        entity_type: str,
        entity_id: str | None,
        entity_name: str,
        previous_values: dict[str, Any] | None,
        new_values: dict[str, Any] | None,
        result: str,
        ip_address: str | None,
        request_id: str | None,
        metadata_json: dict[str, Any] | None,
    ) -> AuditLogRecord:
        record = AuditLogRecord(
            id=uuid.uuid4(),
            actor_user_id=_parse_uuid(actor_user_id),
            actor_name=actor_name[:120] if actor_name else "System",
            actor_role=actor_role[:24] if actor_role else "system",
            action=action[:64],
            module=module[:32],
            entity_type=entity_type[:40],
            entity_id=str(entity_id)[:64] if entity_id else None,
            entity_name=entity_name[:200] if entity_name else "",
            previous_values=previous_values,
            new_values=new_values,
            result="failure" if result == "failure" else "success",
            ip_address=ip_address[:64] if ip_address else None,
            request_id=request_id[:64] if request_id else None,
            metadata_json=metadata_json,
        )
        with session_scope() as db:
            db.add(record)
            db.flush()
            db.refresh(record)
            db.expunge(record)
            return record

    def get_by_id(self, event_id: str) -> AuditLogRecord | None:
        parsed = _parse_uuid(event_id)
        if parsed is None:
            return None
        with session_scope() as db:
            record = db.scalar(select(AuditLogRecord).where(AuditLogRecord.id == parsed))
            if record is not None:
                db.expunge(record)
            return record

    def _apply_filters(
        self,
        stmt,
        *,
        search: str | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        actor_user_id: str | None = None,
        role: str | None = None,
        module: str | None = None,
        action: str | None = None,
        result: str | None = None,
    ):
        if search and search.strip():
            pattern = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    AuditLogRecord.actor_name.ilike(pattern),
                    AuditLogRecord.action.ilike(pattern),
                    AuditLogRecord.module.ilike(pattern),
                    AuditLogRecord.entity_name.ilike(pattern),
                    AuditLogRecord.entity_id.ilike(pattern),
                    AuditLogRecord.entity_type.ilike(pattern),
                    AuditLogRecord.ip_address.ilike(pattern),
                    AuditLogRecord.request_id.ilike(pattern),
                )
            )
        if date_from is not None:
            stmt = stmt.where(AuditLogRecord.created_at >= date_from)
        if date_to is not None:
            stmt = stmt.where(AuditLogRecord.created_at <= date_to)
        if actor_user_id:
            parsed_actor = _parse_uuid(actor_user_id)
            if parsed_actor is not None:
                stmt = stmt.where(AuditLogRecord.actor_user_id == parsed_actor)
        if role:
            stmt = stmt.where(AuditLogRecord.actor_role == role.strip().lower())
        if module:
            stmt = stmt.where(AuditLogRecord.module == module.strip().lower())
        if action:
            stmt = stmt.where(AuditLogRecord.action == action.strip())
        if result in {"success", "failure"}:
            stmt = stmt.where(AuditLogRecord.result == result)
        return stmt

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
    ) -> tuple[list[AuditLogRecord], int]:
        with session_scope() as db:
            base = self._apply_filters(
                select(AuditLogRecord),
                search=search,
                date_from=date_from,
                date_to=date_to,
                actor_user_id=actor_user_id,
                role=role,
                module=module,
                action=action,
                result=result,
            )
            count_stmt = self._apply_filters(
                select(func.count(AuditLogRecord.id)),
                search=search,
                date_from=date_from,
                date_to=date_to,
                actor_user_id=actor_user_id,
                role=role,
                module=module,
                action=action,
                result=result,
            )
            total = int(db.scalar(count_stmt) or 0)
            order = (
                AuditLogRecord.created_at.asc()
                if sort_dir.lower() == "asc"
                else AuditLogRecord.created_at.desc()
            )
            rows = list(
                db.scalars(
                    base.order_by(order, AuditLogRecord.id.desc())
                    .offset((page - 1) * page_size)
                    .limit(page_size)
                ).all()
            )
            for row in rows:
                db.expunge(row)
            return rows, total

    def list_recent(
        self,
        *,
        limit: int = 12,
        modules: tuple[str, ...] | None = None,
        since: datetime | None = None,
    ) -> list[AuditLogRecord]:
        with session_scope() as db:
            stmt = select(AuditLogRecord)
            if modules:
                stmt = stmt.where(AuditLogRecord.module.in_(modules))
            if since is not None:
                stmt = stmt.where(AuditLogRecord.created_at >= since)
            rows = list(
                db.scalars(
                    stmt.order_by(AuditLogRecord.created_at.desc()).limit(limit)
                ).all()
            )
            for row in rows:
                db.expunge(row)
            return rows

    def filter_options(self) -> dict[str, Any]:
        with session_scope() as db:
            modules = sorted(
                {
                    row
                    for row in db.scalars(select(AuditLogRecord.module).distinct()).all()
                    if row
                }
            )
            actions = sorted(
                {
                    row
                    for row in db.scalars(select(AuditLogRecord.action).distinct()).all()
                    if row
                }
            )
            roles = sorted(
                {
                    row
                    for row in db.scalars(select(AuditLogRecord.actor_role).distinct()).all()
                    if row
                }
            )
            actor_rows = db.execute(
                select(
                    AuditLogRecord.actor_user_id,
                    AuditLogRecord.actor_name,
                    AuditLogRecord.actor_role,
                )
                .where(AuditLogRecord.actor_user_id.is_not(None))
                .distinct()
            ).all()
            seen_users: dict[str, dict[str, str]] = {}
            for uid, name, role in actor_rows:
                key = str(uid)
                if key not in seen_users:
                    seen_users[key] = {"id": key, "name": name or "Unknown", "role": role or "system"}
            users = sorted(seen_users.values(), key=lambda item: item["name"].lower())
            return {
                "modules": modules,
                "actions": actions,
                "roles": roles,
                "users": users,
            }


audit_repository = AuditRepository()

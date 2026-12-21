from datetime import datetime
from typing import Any

from pydantic import BaseModel


class AuditLogPublic(BaseModel):
    id: str
    actor_user_id: str | None = None
    actor_name: str
    actor_role: str
    action: str
    module: str
    entity_type: str
    entity_id: str | None = None
    entity_name: str
    previous_values: dict[str, Any] | None = None
    new_values: dict[str, Any] | None = None
    result: str
    ip_address: str | None = None
    request_id: str | None = None
    metadata: dict[str, Any] | None = None
    created_at: datetime


class AuditActorOption(BaseModel):
    id: str
    name: str
    role: str


class AuditLogFilterOptions(BaseModel):
    modules: list[str]
    actions: list[str]
    roles: list[str]
    users: list[AuditActorOption]


class AuditLogListResponse(BaseModel):
    items: list[AuditLogPublic]
    total: int
    page: int
    page_size: int
    filters: AuditLogFilterOptions

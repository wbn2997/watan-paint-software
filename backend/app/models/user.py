from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Literal
from uuid import uuid4

Role = Literal["admin", "accounts", "sales", "customer"]
AccountStatus = Literal["pending", "approved", "rejected", "blocked"]


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


@dataclass
class User:
    email: str
    password_hash: str
    role: Role
    status: AccountStatus
    full_name: str
    business_name: str = ""
    mobile: str = ""
    rejection_reason: str | None = None
    is_active: bool = True
    id: str = field(default_factory=lambda: str(uuid4()))
    created_at: datetime = field(default_factory=utc_now)
    updated_at: datetime = field(default_factory=utc_now)

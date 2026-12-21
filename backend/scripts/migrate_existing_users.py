"""Migrate preserved staff accounts into PostgreSQL without printing secrets."""

import json
from datetime import datetime
from pathlib import Path

from sqlalchemy import select

from app.models.accounts import RoleRecord, StaffProfile, UserAccount
from app.repositories.user_repository import session_scope

SNAPSHOT = Path.home() / "AppData" / "Local" / "Temp" / "watan-user-snapshot.json"
PRESERVED_EMAILS = ("admin@watanpaint.com", "sales@watanpaint.com")
ROLE_SEED = (
    ("admin", "WATAN administrator"),
    ("sales", "WATAN sales user"),
    ("customer", "WATAN workshop customer"),
)


def _parse_dt(value: str) -> datetime:
    return datetime.fromisoformat(value)


def ensure_roles(session) -> dict[str, RoleRecord]:
    roles: dict[str, RoleRecord] = {}
    for name, description in ROLE_SEED:
        role = session.scalar(select(RoleRecord).where(RoleRecord.name == name))
        if role is None:
            role = RoleRecord(name=name, description=description)
            session.add(role)
            session.flush()
        roles[name] = role
    return roles


def main() -> None:
    if not SNAPSHOT.exists():
        raise SystemExit("Existing user snapshot was not found.")
    records = json.loads(SNAPSHOT.read_text(encoding="utf-8"))
    by_email = {item["email"].lower(): item for item in records}

    created = []
    skipped = []
    with session_scope() as session:
        roles = ensure_roles(session)
        for email in PRESERVED_EMAILS:
            existing = session.scalar(select(UserAccount).where(UserAccount.email == email))
            if existing is not None:
                skipped.append(email)
                continue
            record = by_email.get(email)
            if record is None:
                raise SystemExit(f"Preserved account {email} is missing from the snapshot.")
            if not str(record["password_hash"]).startswith("$2"):
                raise SystemExit(f"Preserved account {email} does not have a compatible bcrypt hash.")
            account = UserAccount(
                email=email,
                password_hash=record["password_hash"],
                role_id=roles[record["role"]].id,
                status=record["status"],
                is_active=record["status"] == "approved",
                created_at=_parse_dt(record["created_at"]),
                updated_at=_parse_dt(record["updated_at"]),
            )
            session.add(account)
            session.flush()
            session.add(
                StaffProfile(
                    user_id=account.id,
                    full_name=record["full_name"],
                    business_name=record["business_name"],
                    mobile=record["mobile"] or None,
                )
            )
            created.append(email)

    print("migrated", created)
    print("already_present", skipped)


if __name__ == "__main__":
    main()

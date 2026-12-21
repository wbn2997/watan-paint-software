from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.accounts import RoleRecord, StaffProfile, UserAccount
from app.models.user import User, utc_now
from app.repositories.user_repository import session_scope, to_domain_user, user_repository


class AdminProvisioningError(Exception):
    pass


def provision_initial_admin(
    *,
    name: str,
    email: str,
    password: str,
    db: Session | None = None,
) -> User:
    cleaned_name = name.strip()
    cleaned_email = email.strip().lower()
    if len(cleaned_name) < 2:
        raise AdminProvisioningError("Initial admin name is required.")
    if "@" not in cleaned_email:
        raise AdminProvisioningError("Initial admin email is required.")
    if len(password) < 8 or len(password) > 72:
        raise AdminProvisioningError("Initial admin password must be between 8 and 72 characters.")

    def _provision(session: Session) -> User:
        existing_admin = session.scalar(
            select(UserAccount.id).join(RoleRecord).where(RoleRecord.name == "admin").limit(1)
        )
        if existing_admin is not None:
            raise AdminProvisioningError("An Admin account already exists.")
        existing_email = session.scalar(select(UserAccount.id).where(UserAccount.email == cleaned_email))
        if existing_email is not None:
            raise AdminProvisioningError("An account with this email already exists.")
        role = session.scalar(select(RoleRecord).where(RoleRecord.name == "admin"))
        if role is None:
            raise AdminProvisioningError("Admin role is not provisioned.")
        account = UserAccount(
            email=cleaned_email,
            password_hash=hash_password(password),
            role_id=role.id,
            status="approved",
            is_active=True,
            created_at=utc_now(),
            updated_at=utc_now(),
        )
        session.add(account)
        session.flush()
        session.add(
            StaffProfile(
                user_id=account.id,
                full_name=cleaned_name,
                business_name="WATAN Head Office",
                mobile=None,
            )
        )
        session.flush()
        session.refresh(account)
        loaded = user_repository._load(session, account.id)
        assert loaded is not None
        return to_domain_user(loaded)

    if db is not None:
        return _provision(db)

    with session_scope() as session:
        return _provision(session)

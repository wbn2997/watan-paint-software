import uuid
from contextlib import contextmanager
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.db.session import SessionLocal
from app.models.accounts import CustomerProfile, RoleRecord, StaffProfile, UserAccount
from app.models.user import AccountStatus, Role, User, utc_now


def _parse_uuid(value: str) -> uuid.UUID | None:
    try:
        return uuid.UUID(str(value))
    except (TypeError, ValueError):
        return None


def _digits(value: str) -> str:
    return "".join(ch for ch in value if ch.isdigit())


@contextmanager
def session_scope():
    if SessionLocal is None:
        raise RuntimeError("Database is not configured.")
    db = SessionLocal()
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def _account_query():
    return select(UserAccount).options(
        joinedload(UserAccount.role),
        joinedload(UserAccount.customer_profile),
        joinedload(UserAccount.staff_profile),
    )


def to_domain_user(account: UserAccount) -> User:
    role_name = account.role.name
    if role_name == "customer" and account.customer_profile is not None:
        profile = account.customer_profile
        full_name = profile.full_name
        business_name = profile.business_name
        mobile = profile.mobile or ""
        rejection_reason = profile.rejection_reason
    elif account.staff_profile is not None:
        profile = account.staff_profile
        full_name = profile.full_name
        business_name = profile.business_name
        mobile = profile.mobile or ""
        rejection_reason = None
    else:
        full_name = ""
        business_name = ""
        mobile = ""
        rejection_reason = None

    status = account.status
    if not account.is_active and status == "approved":
        status = "blocked"

    return User(
        id=str(account.id),
        email=account.email,
        password_hash=account.password_hash,
        role=role_name,  # type: ignore[arg-type]
        status=status,  # type: ignore[arg-type]
        full_name=full_name,
        business_name=business_name,
        mobile=mobile,
        rejection_reason=rejection_reason,
        is_active=account.is_active,
        created_at=account.created_at,
        updated_at=account.updated_at,
    )


class UserRepository:
    """PostgreSQL-backed user store. Application users persist across API restarts."""

    def _role(self, db: Session, role_name: str) -> RoleRecord:
        role = db.scalar(select(RoleRecord).where(RoleRecord.name == role_name))
        if role is None:
            raise RuntimeError(f"Role '{role_name}' is not provisioned.")
        return role

    def _load(self, db: Session, user_id: uuid.UUID) -> UserAccount | None:
        return db.scalar(_account_query().where(UserAccount.id == user_id))

    def create(self, user: User) -> User:
        user_id = _parse_uuid(user.id) or uuid.uuid4()
        with session_scope() as db:
            role = self._role(db, user.role)
            account = UserAccount(
                id=user_id,
                email=user.email.strip().lower(),
                password_hash=user.password_hash,
                role_id=role.id,
                status=user.status,
                is_active=user.is_active,
                created_at=user.created_at,
                updated_at=user.updated_at,
            )
            db.add(account)
            db.flush()
            if user.role == "customer":
                db.add(
                    CustomerProfile(
                        user_id=account.id,
                        full_name=user.full_name,
                        business_name=user.business_name,
                        mobile=_digits(user.mobile) or user.mobile,
                        rejection_reason=user.rejection_reason,
                    )
                )
            else:
                db.add(
                    StaffProfile(
                        user_id=account.id,
                        full_name=user.full_name,
                        business_name=user.business_name,
                        mobile=_digits(user.mobile) or None,
                    )
                )
            db.flush()
            loaded = self._load(db, account.id)
            assert loaded is not None
            return to_domain_user(loaded)

    def update(self, user: User) -> User:
        user_id = _parse_uuid(user.id)
        if user_id is None:
            raise RuntimeError("User id is invalid.")
        with session_scope() as db:
            account = self._load(db, user_id)
            if account is None:
                raise RuntimeError("User not found.")
            account.email = user.email.strip().lower()
            account.password_hash = user.password_hash
            if account.role.name != user.role:
                account.role_id = self._role(db, user.role).id
            account.status = user.status
            account.is_active = False if user.status == "blocked" else user.is_active
            account.updated_at = utc_now()
            if account.role.name == "customer" and account.customer_profile is not None:
                account.customer_profile.full_name = user.full_name
                account.customer_profile.business_name = user.business_name
                account.customer_profile.mobile = _digits(user.mobile) or user.mobile
                account.customer_profile.rejection_reason = user.rejection_reason
            elif account.staff_profile is not None:
                account.staff_profile.full_name = user.full_name
                account.staff_profile.business_name = user.business_name
                account.staff_profile.mobile = _digits(user.mobile) or None
            db.flush()
            loaded = self._load(db, account.id)
            assert loaded is not None
            return to_domain_user(loaded)

    def get_by_id(self, user_id: str) -> User | None:
        parsed = _parse_uuid(user_id)
        if parsed is None:
            return None
        with session_scope() as db:
            account = self._load(db, parsed)
            return to_domain_user(account) if account is not None else None

    def get_by_email(self, email: str) -> User | None:
        needle = email.strip().lower()
        with session_scope() as db:
            account = db.scalar(_account_query().where(UserAccount.email == needle))
            return to_domain_user(account) if account is not None else None

    def get_by_mobile(self, mobile: str) -> User | None:
        needle = _digits(mobile)
        if not needle:
            return None
        with session_scope() as db:
            customer = db.scalar(
                _account_query()
                .join(CustomerProfile)
                .where(CustomerProfile.mobile == needle)
            )
            if customer is not None:
                return to_domain_user(customer)
            staff = db.scalar(
                _account_query()
                .join(StaffProfile)
                .where(StaffProfile.mobile == needle)
            )
            return to_domain_user(staff) if staff is not None else None

    def list_staff(self) -> list[User]:
        role_order = {"admin": 0, "accounts": 1, "sales": 2}
        with session_scope() as db:
            accounts = db.scalars(
                _account_query().join(RoleRecord).where(RoleRecord.name.in_(("admin", "accounts", "sales")))
            ).unique().all()
            users = [to_domain_user(account) for account in accounts]
            return sorted(users, key=lambda user: (role_order.get(user.role, 9), user.full_name.lower()))

    def list_users(
        self,
        *,
        role: Role | None = None,
        status: AccountStatus | None = None,
    ) -> list[User]:
        with session_scope() as db:
            query = _account_query().join(RoleRecord)
            if role is not None:
                query = query.where(RoleRecord.name == role)
            accounts = db.scalars(query).unique().all()
            users = [to_domain_user(account) for account in accounts]
            if status is not None:
                users = [user for user in users if user.status == status]
            return sorted(users, key=lambda user: user.created_at, reverse=True)

    def store_reset_token(
        self,
        email: str,
        token_hash: str,
        expires_at: datetime | None = None,
    ) -> None:
        with session_scope() as db:
            account = db.scalar(select(UserAccount).where(UserAccount.email == email.lower()))
            if account is not None:
                account.reset_token = token_hash
                account.reset_token_expires_at = expires_at
                account.updated_at = datetime.now(timezone.utc)

    def get_reset_token(self, email: str) -> str | None:
        with session_scope() as db:
            account = db.scalar(select(UserAccount).where(UserAccount.email == email.lower()))
            return account.reset_token if account is not None else None

    def get_by_reset_token_hash(self, token_hash: str) -> tuple[User, datetime | None] | None:
        with session_scope() as db:
            account = db.scalar(
                _account_query().where(UserAccount.reset_token == token_hash)
            )
            if account is None:
                return None
            return to_domain_user(account), account.reset_token_expires_at

    def complete_password_reset(self, user_id: str, new_password_hash: str) -> bool:
        parsed = _parse_uuid(user_id)
        if parsed is None:
            return False
        with session_scope() as db:
            account = db.scalar(select(UserAccount).where(UserAccount.id == parsed))
            if account is None:
                return False
            account.password_hash = new_password_hash
            account.reset_token = None
            account.reset_token_expires_at = None
            account.updated_at = datetime.now(timezone.utc)
            db.flush()
            return True

    def delete(self, user_id: str) -> bool:
        parsed = _parse_uuid(user_id)
        if parsed is None:
            return False
        with session_scope() as db:
            account = db.scalar(select(UserAccount).where(UserAccount.id == parsed))
            if account is None:
                return False
            db.delete(account)
            db.flush()
            return True

    def admin_exists(self) -> bool:
        with session_scope() as db:
            account = db.scalar(
                select(UserAccount.id).join(RoleRecord).where(RoleRecord.name == "admin").limit(1)
            )
            return account is not None


user_repository = UserRepository()

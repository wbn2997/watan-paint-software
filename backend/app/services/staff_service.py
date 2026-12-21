import secrets
import string

from fastapi import HTTPException, status

from app.core.security import hash_password
from app.models.user import User
from app.repositories.user_repository import UserRepository, user_repository
from app.schemas.staff import (
    CreateStaffRequest,
    ResetStaffPasswordRequest,
    StaffListResponse,
    StaffMutationResponse,
    StaffPublic,
    UpdateStaffRequest,
)
from app.services.audit_service import audit_service


def to_staff_public(user: User) -> StaffPublic:
    return StaffPublic(
        id=user.id,
        email=user.email,
        role=user.role,
        status=user.status,
        full_name=user.full_name,
        created_at=user.created_at,
        updated_at=user.updated_at,
    )


def generate_temporary_password() -> str:
    alphabet = string.ascii_letters + string.digits
    token = "".join(secrets.choice(alphabet) for _ in range(10))
    return f"Wt{token}9"


class StaffService:
    def __init__(self, repository: UserRepository) -> None:
        self.repository = repository

    def list_staff(self) -> StaffListResponse:
        items = [to_staff_public(user) for user in self.repository.list_staff()]
        return StaffListResponse(items=items, total=len(items))

    def get_staff(self, staff_id: str) -> User:
        user = self.repository.get_by_id(staff_id)
        if user is None or user.role not in {"admin", "accounts", "sales"}:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Staff account not found.")
        return user

    def _require_manageable_staff(self, staff_id: str) -> User:
        user = self.get_staff(staff_id)
        if user.role not in {"accounts", "sales"}:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Admin accounts cannot be changed from staff management.",
            )
        return user

    def create_sales_user(self, payload: CreateStaffRequest, *, actor: User | None = None) -> StaffMutationResponse:
        if payload.role not in {"accounts", "sales"}:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Accounts and Sales staff accounts can be created by an Admin.",
            )
        if self.repository.get_by_email(payload.email):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists.",
            )

        temporary_password = generate_temporary_password() if payload.invitation else None
        password = temporary_password or payload.password
        if not password:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Set a password or create the account with an invitation.",
            )

        desk = "WATAN Accounts Desk" if payload.role == "accounts" else "WATAN Sales Desk"
        user = User(
            email=str(payload.email).lower(),
            password_hash=hash_password(password),
            role=payload.role,
            status="approved",
            full_name=payload.full_name,
            business_name=desk,
            mobile="",
            is_active=True,
        )
        user = self.repository.create(user)
        audit_service.log(
            action="staff.created",
            module="staff",
            entity_type="staff",
            entity_id=user.id,
            entity_name=user.full_name or user.email,
            actor=actor,
            new_values={
                "full_name": user.full_name,
                "email": user.email,
                "role": user.role,
                "status": user.status,
            },
        )
        return StaffMutationResponse(user=to_staff_public(user), temporary_password=temporary_password)

    def update_sales_user(
        self,
        staff_id: str,
        payload: UpdateStaffRequest,
        *,
        actor: User | None = None,
    ) -> StaffPublic:
        user = self._require_manageable_staff(staff_id)
        before = {
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
        }
        if payload.role is not None and payload.role not in {"accounts", "sales"}:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Staff accounts can only be assigned Accounts or Sales roles.",
            )
        if payload.email is not None:
            existing = self.repository.get_by_email(str(payload.email))
            if existing is not None and existing.id != user.id:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="An account with this email already exists.",
                )
            user.email = str(payload.email).lower()
        if payload.full_name is not None:
            user.full_name = payload.full_name
        if payload.role is not None:
            user.role = payload.role
            user.business_name = (
                "WATAN Accounts Desk" if payload.role == "accounts" else "WATAN Sales Desk"
            )
        self.repository.update(user)
        after = {
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
        }
        action = "staff.role_changed" if before["role"] != after["role"] else "staff.updated"
        audit_service.log(
            action=action,
            module="staff",
            entity_type="staff",
            entity_id=user.id,
            entity_name=user.full_name or user.email,
            actor=actor,
            previous_values=before,
            new_values=after,
        )
        return to_staff_public(user)

    def set_sales_status(self, staff_id: str, *, active: bool, actor: User | None = None) -> StaffPublic:
        user = self._require_manageable_staff(staff_id)
        before = {"status": user.status, "is_active": user.is_active}
        user.status = "approved" if active else "blocked"
        user.is_active = active
        self.repository.update(user)
        audit_service.log(
            action="staff.activated" if active else "staff.deactivated",
            module="staff",
            entity_type="staff",
            entity_id=user.id,
            entity_name=user.full_name or user.email,
            actor=actor,
            previous_values=before,
            new_values={"status": user.status, "is_active": user.is_active},
        )
        return to_staff_public(user)

    def reset_sales_password(
        self,
        staff_id: str,
        payload: ResetStaffPasswordRequest,
        *,
        actor: User | None = None,
    ) -> StaffMutationResponse:
        user = self._require_manageable_staff(staff_id)
        temporary_password = generate_temporary_password() if payload.invitation else None
        password = temporary_password or payload.password
        if not password:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Set a new password or issue a temporary invitation password.",
            )
        user.password_hash = hash_password(password)
        self.repository.update(user)
        audit_service.log(
            action="staff.password_reset",
            module="staff",
            entity_type="staff",
            entity_id=user.id,
            entity_name=user.full_name or user.email,
            actor=actor,
            metadata={"method": "invitation" if payload.invitation else "direct"},
        )
        return StaffMutationResponse(user=to_staff_public(user), temporary_password=temporary_password)

    def delete_staff_user(self, staff_id: str, *, actor: User | None = None) -> None:
        user = self._require_manageable_staff(staff_id)
        before = {
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
            "status": user.status,
        }
        self.repository.delete(user.id)
        audit_service.log(
            action="staff.deleted",
            module="staff",
            entity_type="staff",
            entity_id=user.id,
            entity_name=user.full_name or user.email,
            actor=actor,
            previous_values=before,
        )


staff_service = StaffService(user_repository)

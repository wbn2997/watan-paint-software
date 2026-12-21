import uuid

from fastapi import HTTPException, status
from sqlalchemy import select

from app.models.accounts import CustomerApprovalHistory
from app.models.user import User
from app.repositories.user_repository import UserRepository, session_scope, user_repository
from app.schemas.customer import CustomerPublic
from app.services.audit_service import audit_service
from app.services.customer_service import CustomerService, customer_service, to_customer_public


class ApprovalService:
    def __init__(
        self,
        repository: UserRepository,
        customers: CustomerService,
    ) -> None:
        self.repository = repository
        self.customers = customers

    def _record(
        self,
        *,
        customer: User,
        reviewer: User,
        action: str,
        previous_status: str,
        new_status: str,
        reason: str | None = None,
    ) -> None:
        with session_scope() as db:
            db.add(
                CustomerApprovalHistory(
                    customer_user_id=uuid.UUID(customer.id),
                    reviewer_admin_id=uuid.UUID(reviewer.id),
                    action=action,
                    previous_status=previous_status,
                    new_status=new_status,
                    reason=reason,
                )
            )

    def history_for(self, customer_id: str) -> list[CustomerApprovalHistory]:
        with session_scope() as db:
            return list(
                db.scalars(
                    select(CustomerApprovalHistory)
                    .where(CustomerApprovalHistory.customer_user_id == uuid.UUID(customer_id))
                    .order_by(CustomerApprovalHistory.created_at.asc())
                )
            )

    def approve(self, customer_id: str, reviewer: User) -> CustomerPublic:
        user = self.customers.get_customer(customer_id)
        if user.status == "blocked":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Unblock this customer before approving the account.",
            )
        previous_status = user.status
        user.status = "approved"
        user.is_active = True
        user.rejection_reason = None
        updated = self.repository.update(user)
        self._record(
            customer=updated,
            reviewer=reviewer,
            action="approved",
            previous_status=previous_status,
            new_status="approved",
        )
        audit_service.log(
            action="customer.approved",
            module="customers",
            entity_type="customer",
            entity_id=updated.id,
            entity_name=updated.business_name or updated.full_name,
            actor=reviewer,
            previous_values={"status": previous_status},
            new_values={"status": "approved", "is_active": True},
        )
        return to_customer_public(updated)

    def reject(self, customer_id: str, reason: str, reviewer: User) -> CustomerPublic:
        user = self.customers.get_customer(customer_id)
        if user.status == "approved":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Approved customers should be blocked instead of rejected.",
            )
        previous_status = user.status
        user.status = "rejected"
        user.is_active = False
        user.rejection_reason = reason.strip()
        updated = self.repository.update(user)
        self._record(
            customer=updated,
            reviewer=reviewer,
            action="rejected",
            previous_status=previous_status,
            new_status="rejected",
            reason=user.rejection_reason,
        )
        audit_service.log(
            action="customer.rejected",
            module="customers",
            entity_type="customer",
            entity_id=updated.id,
            entity_name=updated.business_name or updated.full_name,
            actor=reviewer,
            previous_values={"status": previous_status},
            new_values={"status": "rejected", "is_active": False, "rejection_reason": user.rejection_reason},
        )
        return to_customer_public(updated)

    def block(self, customer_id: str, reviewer: User) -> CustomerPublic:
        user = self.customers.get_customer(customer_id)
        previous_status = user.status
        user.status = "blocked"
        user.is_active = False
        updated = self.repository.update(user)
        self._record(
            customer=updated,
            reviewer=reviewer,
            action="blocked",
            previous_status=previous_status,
            new_status="blocked",
        )
        audit_service.log(
            action="customer.blocked",
            module="customers",
            entity_type="customer",
            entity_id=updated.id,
            entity_name=updated.business_name or updated.full_name,
            actor=reviewer,
            previous_values={"status": previous_status, "is_active": True},
            new_values={"status": "blocked", "is_active": False},
        )
        return to_customer_public(updated)

    def unblock(self, customer_id: str, reviewer: User) -> CustomerPublic:
        user = self.customers.get_customer(customer_id)
        if user.status != "blocked":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Only blocked customers can be unblocked.",
            )
        previous_status = user.status
        user.status = "approved"
        user.is_active = True
        updated = self.repository.update(user)
        self._record(
            customer=updated,
            reviewer=reviewer,
            action="unblocked",
            previous_status=previous_status,
            new_status="approved",
        )
        audit_service.log(
            action="customer.unblocked",
            module="customers",
            entity_type="customer",
            entity_id=updated.id,
            entity_name=updated.business_name or updated.full_name,
            actor=reviewer,
            previous_values={"status": previous_status, "is_active": False},
            new_values={"status": "approved", "is_active": True},
        )
        return to_customer_public(updated)


approval_service = ApprovalService(user_repository, customer_service)

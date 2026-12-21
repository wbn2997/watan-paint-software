from fastapi import HTTPException, status

from app.core.messages import ALLOWED_CUSTOMER_STATUSES
from app.models.user import AccountStatus, User
from app.repositories.user_repository import UserRepository, user_repository
from app.schemas.customer import CustomerListResponse, CustomerPublic


def to_customer_public(user: User) -> CustomerPublic:
    return CustomerPublic(
        id=user.id,
        email=user.email,
        role=user.role,
        status=user.status,
        full_name=user.full_name,
        business_name=user.business_name,
        mobile=user.mobile,
        rejection_reason=user.rejection_reason,
        created_at=user.created_at,
        updated_at=user.updated_at,
    )


class CustomerService:
    def __init__(self, repository: UserRepository) -> None:
        self.repository = repository

    def list_customers(
        self,
        *,
        status_filter: str | None,
        page: int,
        page_size: int,
        search: str | None = None,
    ) -> CustomerListResponse:
        status_value: AccountStatus | None = None
        if status_filter:
            if status_filter not in ALLOWED_CUSTOMER_STATUSES:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Invalid customer status filter.",
                )
            status_value = status_filter  # type: ignore[assignment]
        customers = self.repository.list_users(role="customer", status=status_value)
        if search:
            needle = search.strip().lower()
            customers = [
                user
                for user in customers
                if needle in user.full_name.lower()
                or needle in user.business_name.lower()
                or needle in user.email.lower()
                or needle in user.mobile.lower()
            ]
        total = len(customers)
        start = (page - 1) * page_size
        items = [to_customer_public(user) for user in customers[start : start + page_size]]
        return CustomerListResponse(items=items, total=total, page=page, page_size=page_size)

    def get_customer(self, customer_id: str) -> User:
        user = self.repository.get_by_id(customer_id)
        if user is None or user.role != "customer":
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found.")
        return user


customer_service = CustomerService(user_repository)

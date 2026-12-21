from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.deps import require_roles
from app.models.user import User
from app.schemas.customer import CustomerListResponse, CustomerPublic
from app.services.customer_service import customer_service, to_customer_public

router = APIRouter(prefix="/ops/customers", tags=["ops-customers"])


@router.get("", response_model=CustomerListResponse)
def list_authorized_customers(
    search: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_roles("admin", "accounts")),
) -> CustomerListResponse:
    return customer_service.list_customers(
        status_filter="approved",
        page=page,
        page_size=page_size,
        search=search,
    )


@router.get("/{customer_id}", response_model=CustomerPublic)
def get_authorized_customer(
    customer_id: str,
    _: User = Depends(require_roles("admin", "accounts")),
) -> CustomerPublic:
    customer = customer_service.get_customer(customer_id)
    if customer.status != "approved":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found.")
    return to_customer_public(customer)

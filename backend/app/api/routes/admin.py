from fastapi import APIRouter, Depends, Query

from app.core.deps import require_roles
from app.models.user import User
from app.schemas.customer import CustomerListResponse, CustomerPublic, RejectCustomerRequest
from app.services.approval_service import approval_service
from app.services.customer_service import customer_service, to_customer_public

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/customers", response_model=CustomerListResponse)
def list_customers(
    status_filter: str | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_roles("admin", "accounts")),
) -> CustomerListResponse:
    return customer_service.list_customers(
        status_filter=status_filter,
        page=page,
        page_size=page_size,
        search=search,
    )


@router.get("/customers/pending", response_model=CustomerListResponse)
def list_pending_customers(
    search: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_roles("admin", "accounts")),
) -> CustomerListResponse:
    return customer_service.list_customers(
        status_filter="pending",
        page=page,
        page_size=page_size,
        search=search,
    )


@router.get("/customers/{customer_id}", response_model=CustomerPublic)
def get_customer(
    customer_id: str,
    _: User = Depends(require_roles("admin", "accounts")),
) -> CustomerPublic:
    return to_customer_public(customer_service.get_customer(customer_id))


@router.patch("/customers/{customer_id}/approve", response_model=CustomerPublic)
def approve_customer(
    customer_id: str,
    admin: User = Depends(require_roles("admin")),
) -> CustomerPublic:
    return approval_service.approve(customer_id, admin)


@router.patch("/customers/{customer_id}/reject", response_model=CustomerPublic)
def reject_customer(
    customer_id: str,
    payload: RejectCustomerRequest,
    admin: User = Depends(require_roles("admin")),
) -> CustomerPublic:
    return approval_service.reject(customer_id, payload.reason, admin)


@router.patch("/customers/{customer_id}/block", response_model=CustomerPublic)
def block_customer(
    customer_id: str,
    admin: User = Depends(require_roles("admin")),
) -> CustomerPublic:
    return approval_service.block(customer_id, admin)


@router.patch("/customers/{customer_id}/unblock", response_model=CustomerPublic)
def unblock_customer(
    customer_id: str,
    admin: User = Depends(require_roles("admin")),
) -> CustomerPublic:
    return approval_service.unblock(customer_id, admin)

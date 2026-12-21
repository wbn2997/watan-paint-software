from fastapi import APIRouter, Depends, Response, status

from app.core.deps import require_roles
from app.models.user import User
from app.schemas.staff import (
    CreateStaffRequest,
    ResetStaffPasswordRequest,
    StaffListResponse,
    StaffMutationResponse,
    StaffPublic,
    UpdateStaffRequest,
)
from app.services.staff_service import staff_service, to_staff_public

router = APIRouter(prefix="/admin/staff", tags=["staff"])


@router.get("", response_model=StaffListResponse)
def list_staff(_: User = Depends(require_roles("admin", "accounts"))) -> StaffListResponse:
    return staff_service.list_staff()


@router.post("", response_model=StaffMutationResponse, status_code=201)
def create_staff(
    payload: CreateStaffRequest,
    admin: User = Depends(require_roles("admin")),
) -> StaffMutationResponse:
    return staff_service.create_sales_user(payload, actor=admin)


@router.get("/{staff_id}", response_model=StaffPublic)
def get_staff(
    staff_id: str,
    _: User = Depends(require_roles("admin", "accounts")),
) -> StaffPublic:
    return to_staff_public(staff_service.get_staff(staff_id))


@router.patch("/{staff_id}", response_model=StaffPublic)
def update_staff(
    staff_id: str,
    payload: UpdateStaffRequest,
    admin: User = Depends(require_roles("admin")),
) -> StaffPublic:
    return staff_service.update_sales_user(staff_id, payload, actor=admin)


@router.patch("/{staff_id}/activate", response_model=StaffPublic)
def activate_staff(
    staff_id: str,
    admin: User = Depends(require_roles("admin")),
) -> StaffPublic:
    return staff_service.set_sales_status(staff_id, active=True, actor=admin)


@router.patch("/{staff_id}/deactivate", response_model=StaffPublic)
def deactivate_staff(
    staff_id: str,
    admin: User = Depends(require_roles("admin")),
) -> StaffPublic:
    return staff_service.set_sales_status(staff_id, active=False, actor=admin)


@router.post("/{staff_id}/reset-password", response_model=StaffMutationResponse)
def reset_staff_password(
    staff_id: str,
    payload: ResetStaffPasswordRequest,
    admin: User = Depends(require_roles("admin")),
) -> StaffMutationResponse:
    return staff_service.reset_sales_password(staff_id, payload, actor=admin)


@router.delete("/{staff_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_staff(
    staff_id: str,
    admin: User = Depends(require_roles("admin")),
) -> Response:
    staff_service.delete_staff_user(staff_id, actor=admin)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

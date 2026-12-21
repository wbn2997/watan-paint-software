from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from app.core.security import verify_password
from app.db.session import SessionLocal
from app.models.accounts import CustomerApprovalHistory, RoleRecord, UserAccount
from app.repositories.user_repository import user_repository
from app.services.provisioning import AdminProvisioningError, provision_initial_admin
from tests.test_auth_flow import REGISTER_PAYLOAD, auth_header, login, register_customer
from tests.test_staff_management import admin_token, sales_token


def test_existing_admin_and_sales_accounts_are_persisted() -> None:
    admin = user_repository.get_by_email("admin@watanpaint.com")
    sales = user_repository.get_by_email("sales@watanpaint.com")
    assert admin is not None
    assert sales is not None
    assert admin.role == "admin"
    assert sales.role == "sales"
    assert admin.status == "approved"
    assert sales.status == "approved"


def test_customer_registration_persists_pending_record(client: TestClient) -> None:
    created = register_customer(client)
    assert created.status_code == 201
    stored = user_repository.get_by_email(REGISTER_PAYLOAD["email"])
    assert stored is not None
    assert stored.role == "customer"
    assert stored.status == "pending"

    pending_login = login(client, REGISTER_PAYLOAD["email"], REGISTER_PAYLOAD["password"])
    assert pending_login.status_code == 403
    assert pending_login.json()["detail"]["code"] == "ACCOUNT_PENDING"


def test_admin_approval_records_history_and_allows_login(client: TestClient) -> None:
    created = register_customer(client).json()
    token = admin_token(client)
    approved = client.patch(
        f"/api/v1/admin/customers/{created['id']}/approve",
        headers=auth_header(token),
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == "approved"

    customer_login = login(client, REGISTER_PAYLOAD["email"], REGISTER_PAYLOAD["password"])
    assert customer_login.status_code == 200

    db = SessionLocal()
    try:
        history = db.scalars(
            select(CustomerApprovalHistory).where(
                CustomerApprovalHistory.customer_user_id == created["id"]
            )
        ).all()
        admin = db.scalar(select(UserAccount).where(UserAccount.email == "admin@watanpaint.com"))
        assert len(history) == 1
        assert history[0].action == "approved"
        assert history[0].previous_status == "pending"
        assert history[0].new_status == "approved"
        assert admin is not None
        assert str(history[0].reviewer_admin_id) == str(admin.id)
        assert history[0].created_at is not None
    finally:
        db.close()


def test_rejected_customer_cannot_login(client: TestClient) -> None:
    created = register_customer(client).json()
    token = admin_token(client)
    rejected = client.patch(
        f"/api/v1/admin/customers/{created['id']}/reject",
        headers=auth_header(token),
        json={"reason": "Incomplete workshop documents"},
    )
    assert rejected.status_code == 200
    response = login(client, REGISTER_PAYLOAD["email"], REGISTER_PAYLOAD["password"])
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "ACCOUNT_REJECTED"


def test_initial_admin_provisioning_creates_admin_when_none_exists() -> None:
    db = SessionLocal()
    try:
        admins = db.scalars(
            select(UserAccount)
            .join(RoleRecord)
            .options(joinedload(UserAccount.staff_profile))
            .where(RoleRecord.name == "admin")
        ).unique().all()
        for admin in admins:
            db.delete(admin)
        db.flush()

        created = provision_initial_admin(
            name="Provisioned Admin",
            email="provisioned.admin@example.com",
            password="Provision@123",
            db=db,
        )
        assert created.role == "admin"
        assert created.email == "provisioned.admin@example.com"
        assert created.status == "approved"
        stored = db.scalar(select(UserAccount).where(UserAccount.email == "provisioned.admin@example.com"))
        assert stored is not None
        assert verify_password("Provision@123", stored.password_hash)
        db.rollback()
    finally:
        db.close()

    restored = user_repository.get_by_email("admin@watanpaint.com")
    assert restored is not None
    assert user_repository.get_by_email("provisioned.admin@example.com") is None


def test_initial_admin_provisioning_aborts_when_admin_exists() -> None:
    try:
        provision_initial_admin(
            name="Should Not Create",
            email="another.admin@example.com",
            password="Admin@999",
        )
        raised = False
    except AdminProvisioningError as exc:
        raised = True
        assert "already exists" in str(exc).lower()
    assert raised
    assert user_repository.get_by_email("another.admin@example.com") is None
    assert user_repository.get_by_email("admin@watanpaint.com") is not None


def test_sales_cannot_approve_or_list_admin_customers(client: TestClient) -> None:
    created = register_customer(client).json()
    token = sales_token(client)
    approve = client.patch(
        f"/api/v1/admin/customers/{created['id']}/approve",
        headers=auth_header(token),
    )
    listed = client.get("/api/v1/admin/customers/pending", headers=auth_header(token))
    assert approve.status_code == 403
    assert listed.status_code == 403

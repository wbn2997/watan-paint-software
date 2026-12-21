from fastapi.testclient import TestClient


def login(client: TestClient, identifier: str, password: str):
    return client.post(
        "/api/v1/auth/login",
        json={"identifier": identifier, "password": password},
    )


def auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def admin_token(client: TestClient) -> str:
    response = login(client, "admin@watanpaint.com", "Admin@123")
    assert response.status_code == 200
    return response.json()["access_token"]


def sales_token(client: TestClient) -> str:
    response = login(client, "sales@watanpaint.com", "Sales@123")
    assert response.status_code == 200
    return response.json()["access_token"]


def test_public_register_cannot_create_staff_accounts(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Public Admin",
            "business_name": "Should Stay Customer",
            "mobile": "03001112222",
            "email": "public.admin@example.com",
            "password": "Secret123",
            "confirm_password": "Secret123",
            "role": "admin",
        },
    )
    assert response.status_code == 201
    assert response.json()["role"] == "customer"
    assert response.json()["status"] == "pending"


def test_admin_can_create_and_list_sales_users(client: TestClient) -> None:
    token = admin_token(client)
    created = client.post(
        "/api/v1/admin/staff",
        headers=auth_header(token),
        json={
            "full_name": "Sana Malik",
            "email": "sana.sales@watanpaint.com",
            "password": "Sales@456",
            "role": "sales",
        },
    )
    assert created.status_code == 201
    payload = created.json()
    assert payload["user"]["role"] == "sales"
    assert payload["user"]["status"] == "approved"
    assert payload["temporary_password"] is None
    assert "password" not in payload["user"]

    listed = client.get("/api/v1/admin/staff", headers=auth_header(token))
    assert listed.status_code == 200
    emails = {item["email"] for item in listed.json()["items"]}
    assert "sana.sales@watanpaint.com" in emails
    assert "admin@watanpaint.com" in emails

    sales_login = login(client, "sana.sales@watanpaint.com", "Sales@456")
    assert sales_login.status_code == 200
    assert sales_login.json()["user"]["role"] == "sales"


def test_admin_can_invite_edit_deactivate_and_reset_sales_user(client: TestClient) -> None:
    token = admin_token(client)
    invited = client.post(
        "/api/v1/admin/staff",
        headers=auth_header(token),
        json={
            "full_name": "Invite User",
            "email": "invite.sales@watanpaint.com",
            "invitation": True,
            "role": "sales",
        },
    )
    assert invited.status_code == 201
    staff_id = invited.json()["user"]["id"]
    temporary_password = invited.json()["temporary_password"]
    assert temporary_password
    assert login(client, "invite.sales@watanpaint.com", temporary_password).status_code == 200

    updated = client.patch(
        f"/api/v1/admin/staff/{staff_id}",
        headers=auth_header(token),
        json={"full_name": "Invited Sales", "email": "invited.sales@watanpaint.com", "role": "sales"},
    )
    assert updated.status_code == 200
    assert updated.json()["full_name"] == "Invited Sales"
    assert updated.json()["email"] == "invited.sales@watanpaint.com"
    assert updated.json()["role"] == "sales"

    deactivated = client.patch(
        f"/api/v1/admin/staff/{staff_id}/deactivate",
        headers=auth_header(token),
    )
    assert deactivated.status_code == 200
    assert deactivated.json()["status"] == "blocked"
    blocked_login = login(client, "invited.sales@watanpaint.com", temporary_password)
    assert blocked_login.status_code == 403

    activated = client.patch(
        f"/api/v1/admin/staff/{staff_id}/activate",
        headers=auth_header(token),
    )
    assert activated.status_code == 200
    assert activated.json()["status"] == "approved"

    reset = client.post(
        f"/api/v1/admin/staff/{staff_id}/reset-password",
        headers=auth_header(token),
        json={"invitation": True},
    )
    assert reset.status_code == 200
    new_password = reset.json()["temporary_password"]
    assert new_password
    assert login(client, "invited.sales@watanpaint.com", temporary_password).status_code == 401
    assert login(client, "invited.sales@watanpaint.com", new_password).status_code == 200


def test_admin_cannot_create_admin_or_edit_admin_accounts(client: TestClient) -> None:
    token = admin_token(client)
    create_admin = client.post(
        "/api/v1/admin/staff",
        headers=auth_header(token),
        json={
            "full_name": "Second Admin",
            "email": "second.admin@watanpaint.com",
            "password": "Admin@456",
            "role": "admin",
        },
    )
    assert create_admin.status_code == 422

    staff = client.get("/api/v1/admin/staff", headers=auth_header(token)).json()["items"]
    admin_id = next(item["id"] for item in staff if item["role"] == "admin")
    edit_admin = client.patch(
        f"/api/v1/admin/staff/{admin_id}",
        headers=auth_header(token),
        json={"full_name": "Changed Admin"},
    )
    deactivate_admin = client.patch(
        f"/api/v1/admin/staff/{admin_id}/deactivate",
        headers=auth_header(token),
    )
    assert edit_admin.status_code == 403
    assert deactivate_admin.status_code == 403


def test_sales_cannot_manage_staff_or_approve_customers(client: TestClient) -> None:
    token = sales_token(client)
    list_staff = client.get("/api/v1/admin/staff", headers=auth_header(token))
    create_staff = client.post(
        "/api/v1/admin/staff",
        headers=auth_header(token),
        json={
            "full_name": "Unauthorized Sales",
            "email": "unauthorized.sales@watanpaint.com",
            "password": "Sales@789",
            "role": "sales",
        },
    )
    customers = client.get("/api/v1/admin/customers", headers=auth_header(token))
    assert list_staff.status_code == 403
    assert create_staff.status_code == 403
    assert customers.status_code == 403


def test_unauthenticated_staff_routes_are_rejected(client: TestClient) -> None:
    response = client.get("/api/v1/admin/staff")
    assert response.status_code == 401

from fastapi.testclient import TestClient


REGISTER_PAYLOAD = {
    "full_name": "Ahmed Khan",
    "business_name": "Khan Motors",
    "mobile": "03001234567",
    "email": "ahmed@example.com",
    "password": "Secret123",
    "confirm_password": "Secret123",
}


def register_customer(client: TestClient, **overrides: str) -> dict:
    payload = {**REGISTER_PAYLOAD, **overrides}
    response = client.post("/api/v1/auth/register", json=payload)
    return response


def login(client: TestClient, identifier: str, password: str):
    return client.post(
        "/api/v1/auth/login",
        json={"identifier": identifier, "password": password},
    )


def auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_register_creates_pending_customer(client: TestClient) -> None:
    response = register_customer(client)
    assert response.status_code == 201
    payload = response.json()
    assert payload["status"] == "pending"
    assert payload["role"] == "customer"
    assert "password" not in payload
    assert "password_hash" not in payload


def test_duplicate_email_is_rejected(client: TestClient) -> None:
    register_customer(client)
    response = register_customer(client, mobile="03007654321")
    assert response.status_code == 409


def test_pending_customer_cannot_login(client: TestClient) -> None:
    register_customer(client)
    response = login(client, REGISTER_PAYLOAD["email"], REGISTER_PAYLOAD["password"])
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "ACCOUNT_PENDING"


def test_invalid_credentials(client: TestClient) -> None:
    response = login(client, "missing@example.com", "wrong-pass")
    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password."


def test_admin_can_approve_and_customer_can_login(client: TestClient) -> None:
    created = register_customer(client).json()
    admin_login = login(client, "admin@watanpaint.com", "Admin@123")
    assert admin_login.status_code == 200
    token = admin_login.json()["access_token"]

    pending = client.get("/api/v1/admin/customers/pending", headers=auth_header(token))
    assert pending.status_code == 200
    assert pending.json()["total"] == 1

    approved = client.patch(
        f"/api/v1/admin/customers/{created['id']}/approve",
        headers=auth_header(token),
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == "approved"

    customer_login = login(client, REGISTER_PAYLOAD["email"], REGISTER_PAYLOAD["password"])
    assert customer_login.status_code == 200
    me = client.get(
        "/api/v1/auth/me",
        headers=auth_header(customer_login.json()["access_token"]),
    )
    assert me.status_code == 200
    assert me.json()["email"] == REGISTER_PAYLOAD["email"]


def test_sales_cannot_approve_customers(client: TestClient) -> None:
    created = register_customer(client).json()
    sales_login = login(client, "sales@watanpaint.com", "Sales@123")
    token = sales_login.json()["access_token"]
    response = client.patch(
        f"/api/v1/admin/customers/{created['id']}/approve",
        headers=auth_header(token),
    )
    assert response.status_code == 403


def test_rejected_and_blocked_customers_cannot_login(client: TestClient) -> None:
    created = register_customer(client).json()
    admin_token = login(client, "admin@watanpaint.com", "Admin@123").json()["access_token"]

    rejected = client.patch(
        f"/api/v1/admin/customers/{created['id']}/reject",
        headers=auth_header(admin_token),
        json={"reason": "Incomplete workshop documents"},
    )
    assert rejected.status_code == 200
    rejected_login = login(client, REGISTER_PAYLOAD["email"], REGISTER_PAYLOAD["password"])
    assert rejected_login.status_code == 403
    assert rejected_login.json()["detail"]["code"] == "ACCOUNT_REJECTED"

    client.patch(
        f"/api/v1/admin/customers/{created['id']}/approve",
        headers=auth_header(admin_token),
    )
    blocked = client.patch(
        f"/api/v1/admin/customers/{created['id']}/block",
        headers=auth_header(admin_token),
    )
    assert blocked.status_code == 200
    blocked_login = login(client, REGISTER_PAYLOAD["email"], REGISTER_PAYLOAD["password"])
    assert blocked_login.status_code == 403
    assert blocked_login.json()["detail"]["code"] == "ACCOUNT_BLOCKED"


def test_unauthenticated_admin_route_is_rejected(client: TestClient) -> None:
    response = client.get("/api/v1/admin/customers")
    assert response.status_code == 401


def test_duplicate_mobile_is_rejected(client: TestClient) -> None:
    register_customer(client)
    response = register_customer(client, email="other@example.com")
    assert response.status_code == 409


def test_sales_cannot_list_customers(client: TestClient) -> None:
    sales_login = login(client, "sales@watanpaint.com", "Sales@123")
    token = sales_login.json()["access_token"]
    response = client.get("/api/v1/admin/customers", headers=auth_header(token))
    assert response.status_code == 403


def test_me_requires_authentication(client: TestClient) -> None:
    response = client.get("/api/v1/auth/me")
    assert response.status_code == 401


def test_forgot_password_does_not_reveal_account_existence(client: TestClient) -> None:
    missing = client.post("/api/v1/auth/forgot-password", json={"email": "nobody@example.com"})
    register_customer(client)
    existing = client.post(
        "/api/v1/auth/forgot-password",
        json={"email": REGISTER_PAYLOAD["email"]},
    )
    assert missing.status_code == 200
    assert existing.status_code == 200
    assert missing.json()["message"] == existing.json()["message"]

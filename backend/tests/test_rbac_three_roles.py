"""Three-role RBAC tests (Admin, Accounts, Sales) for WATAN FastAPI backend."""
from fastapi.testclient import TestClient

from tests.test_catalog import _create_tinter
from tests.test_staff_management import admin_token, auth_header, sales_token


def accounts_token(client: TestClient) -> str:
    admin = admin_token(client)
    created = client.post(
        "/api/v1/admin/staff",
        headers=auth_header(admin),
        json={
            "full_name": "WATAN Accounts Tester",
            "email": "accounts-rbac@watanpaint.com",
            "password": "AccountsPassword123!",
            "role": "accounts",
        },
    )
    assert created.status_code == 201, created.text
    logged = client.post(
        "/api/v1/auth/login",
        json={"identifier": "accounts-rbac@watanpaint.com", "password": "AccountsPassword123!"},
    )
    assert logged.status_code == 200, logged.text
    return logged.json()["access_token"]


def test_admin_can_create_accounts_and_sales_but_not_admin(client: TestClient) -> None:
    admin = admin_token(client)

    acc = client.post(
        "/api/v1/admin/staff",
        headers=auth_header(admin),
        json={
            "full_name": "Accounts Staff",
            "email": "acc-create@watanpaint.com",
            "password": "Password123!",
            "role": "accounts",
        },
    )
    assert acc.status_code == 201
    assert acc.json()["user"]["role"] == "accounts"

    escalate = client.post(
        "/api/v1/admin/staff",
        headers=auth_header(admin),
        json={
            "full_name": "Fake Admin",
            "email": "fake-admin@watanpaint.com",
            "password": "Password123!",
            "role": "admin",
        },
    )
    assert escalate.status_code == 422


def test_accounts_role_is_strictly_read_only(client: TestClient) -> None:
    admin = admin_token(client)
    tinter = _create_tinter(client, admin, code="RBAC-1", system_type="1K")
    formula = client.post(
        "/api/v1/formulas",
        headers=auth_header(admin),
        json={
            "car_brand": "Toyota",
            "color_name": "RBAC White",
            "color_code": "RB-1",
            "system_type": "1K",
            "version_date": "2026-12-21",
            "base_volume": 1.0,
            "status": "published",
            "lines": [{"tinter_id": tinter["id"], "weight_g": 100}],
        },
    ).json()

    acc = accounts_token(client)
    # Allowed reads across all modules
    assert client.get("/api/v1/dashboard", headers=auth_header(acc)).status_code == 200
    assert client.get("/api/v1/tinters", headers=auth_header(acc)).status_code == 200
    assert client.get("/api/v1/formulas", headers=auth_header(acc)).status_code == 200
    assert client.get(f"/api/v1/formulas/{formula['id']}", headers=auth_header(acc)).status_code == 200
    assert client.get("/api/v1/admin/customers", headers=auth_header(acc)).status_code == 200
    assert client.get("/api/v1/admin/customers/pending", headers=auth_header(acc)).status_code == 200
    assert client.get("/api/v1/admin/staff", headers=auth_header(acc)).status_code == 200
    assert client.get("/api/v1/analytics", headers=auth_header(acc)).status_code == 200

    # Blocked mutations (403)
    assert client.post(
        "/api/v1/tinters",
        headers=auth_header(acc),
        json={
            "code": "NO-1",
            "description": "Blocked",
            "brand": "WATAN",
            "system_type": "1K",
            "unit": "LTR",
            "ltr": 1.0,
            "specific_gravity": 1.1,
            "price": 1000,
            "status": "active",
        },
    ).status_code == 403
    assert client.delete(f"/api/v1/tinters/{tinter['id']}", headers=auth_header(acc)).status_code == 403
    assert client.post(
        "/api/v1/formulas",
        headers=auth_header(acc),
        json={
            "car_brand": "Toyota",
            "color_name": "Blocked",
            "color_code": "BLK",
            "version_date": "2026-12-21",
            "base_volume": 1.0,
            "status": "draft",
            "lines": [{"tinter_id": tinter["id"], "weight_g": 50}],
        },
    ).status_code == 403
    assert client.post(f"/api/v1/formulas/{formula['id']}/duplicate", headers=auth_header(acc)).status_code == 403
    assert client.delete(f"/api/v1/formulas/{formula['id']}", headers=auth_header(acc)).status_code == 403
    assert client.post(
        "/api/v1/admin/staff",
        headers=auth_header(acc),
        json={
            "full_name": "Blocked Staff",
            "email": "blocked-staff@watanpaint.com",
            "password": "Password123!",
            "role": "sales",
        },
    ).status_code == 403


def test_sales_role_restricted_to_dashboard_tinters_and_formulas_readonly(client: TestClient) -> None:
    admin = admin_token(client)
    tinter = _create_tinter(client, admin, code="RBAC-S1", system_type="2K")
    sales = sales_token(client)

    # Allowed reads
    dash = client.get("/api/v1/dashboard", headers=auth_header(sales))
    assert dash.status_code == 200
    assert dash.json()["recent_customers"] == []
    assert dash.json()["total_customers"] == 0
    assert client.get("/api/v1/tinters", headers=auth_header(sales)).status_code == 200
    assert client.get("/api/v1/formulas", headers=auth_header(sales)).status_code == 200

    # Restricted modules -> 403
    assert client.get("/api/v1/admin/customers", headers=auth_header(sales)).status_code == 403
    assert client.get("/api/v1/admin/customers/pending", headers=auth_header(sales)).status_code == 403
    assert client.get("/api/v1/ops/customers", headers=auth_header(sales)).status_code == 403
    assert client.get("/api/v1/admin/staff", headers=auth_header(sales)).status_code == 403
    assert client.get("/api/v1/analytics", headers=auth_header(sales)).status_code == 403

    # Mutations -> 403
    assert client.post(
        "/api/v1/formulas",
        headers=auth_header(sales),
        json={
            "car_brand": "Honda",
            "color_name": "Blocked Sales",
            "color_code": "BS-1",
            "version_date": "2026-12-21",
            "base_volume": 1.0,
            "status": "draft",
            "lines": [{"tinter_id": tinter["id"], "weight_g": 100}],
        },
    ).status_code == 403

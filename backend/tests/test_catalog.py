from fastapi.testclient import TestClient

from tests.test_staff_management import admin_token, auth_header, sales_token

TINTER_PAYLOAD = {
    "code": "WT-900",
    "description": "Test Magenta",
    "system_type": "2K",
    "unit": "LTR",
    "ltr": 1.0,
    "specific_gravity": 1.41,
    "price": 2340,
    "status": "active",
}


def _create_tinter(client: TestClient, token: str, **overrides) -> dict:
    payload = {**TINTER_PAYLOAD, **overrides}
    created = client.post("/api/v1/tinters", headers=auth_header(token), json=payload)
    assert created.status_code == 201, created.text
    return created.json()


def test_admin_can_list_tinters_with_price_and_purchase_rates(client: TestClient) -> None:
    token = admin_token(client)
    created = _create_tinter(client, token)
    response = client.get("/api/v1/tinters?page_size=100", headers=auth_header(token))
    assert response.status_code == 200
    payload = response.json()
    assert payload["total"] >= 1
    match = next(item for item in payload["items"] if item["id"] == created["id"])
    assert match["code"] == "WT-900"
    assert match["description"] == "Test Magenta"
    assert match["unit"] == "LTR"
    assert match["ltr"] == 1.0
    assert match["specific_gravity"] == 1.41
    assert match["price"] == 2340
    assert match["purchase_rate"] is not None


def test_sales_cannot_see_purchase_rates_or_mutate_tinters(client: TestClient) -> None:
    admin = admin_token(client)
    _create_tinter(client, admin, code="WT-100")
    token = sales_token(client)
    listed = client.get("/api/v1/tinters?page_size=5", headers=auth_header(token))
    assert listed.status_code == 200
    assert listed.json()["items"][0]["purchase_rate"] is None
    assert listed.json()["items"][0]["price"] is not None

    created = client.post(
        "/api/v1/tinters",
        headers=auth_header(token),
        json=TINTER_PAYLOAD,
    )
    assert created.status_code == 403


def test_admin_tinter_crud_and_duplicate_code(client: TestClient) -> None:
    token = admin_token(client)
    created = _create_tinter(client, token)
    tinter_id = created["id"]
    assert created["ltr"] == 1.0
    assert created["price"] == 2340

    duplicate = client.post("/api/v1/tinters", headers=auth_header(token), json=TINTER_PAYLOAD)
    assert duplicate.status_code == 409

    updated_payload = {
        **TINTER_PAYLOAD,
        "description": "Test Magenta Updated",
        "system_type": "1K",
        "unit": "GLN",
        "ltr": 3.6,
    }
    updated = client.put(f"/api/v1/tinters/{tinter_id}", headers=auth_header(token), json=updated_payload)
    assert updated.status_code == 200
    assert updated.json()["description"] == "Test Magenta Updated"
    assert updated.json()["system_type"] == "1K"
    assert updated.json()["unit"] == "GLN"
    assert updated.json()["ltr"] == 3.6

    searched = client.get(
        "/api/v1/tinters?search=Magenta&system_type=1K&unit=GLN&status=active",
        headers=auth_header(token),
    )
    assert searched.status_code == 200
    assert any(item["id"] == tinter_id for item in searched.json()["items"])

    mismatch = client.get(
        "/api/v1/tinters?search=Magenta&system_type=2K&unit=GLN&status=active",
        headers=auth_header(token),
    )
    assert mismatch.status_code == 200
    assert not any(item["id"] == tinter_id for item in mismatch.json()["items"])

    deleted = client.delete(f"/api/v1/tinters/{tinter_id}", headers=auth_header(token))
    assert deleted.status_code == 204


def test_formula_volume_calculation_and_sales_cost_hiding(client: TestClient) -> None:
    admin = admin_token(client)
    white = _create_tinter(
        client,
        admin,
        code="WT-001",
        description="Mixing White",
        specific_gravity=1.18,
        price=1500,
        ltr=3.6,
        unit="GLN",
    )
    created = client.post(
        "/api/v1/formulas",
        headers=auth_header(admin),
        json={
            "car_brand": "Toyota",
            "color_name": "Lab White",
            "color_code": "LAB1",
            "color_description": "Calculation check",
            "version_date": "2026-12-18",
            "base_volume": 1,
            "status": "published",
            "lines": [{"tinter_id": white["id"], "weight_g": 1850}],
        },
    )
    assert created.status_code == 201
    formula = created.json()
    expected_volume = 1850 / (white["specific_gravity"] * 1000)
    assert formula["lines"][0]["volume_l"] == round(expected_volume, 6)
    assert formula["costing"]["purchase_cost"] is not None
    assert formula["costing"]["selling_price"] == round(expected_volume * white["price"], 2)

    sales = sales_token(client)
    viewed = client.get(f"/api/v1/formulas/{formula['id']}", headers=auth_header(sales))
    assert viewed.status_code == 200
    assert viewed.json()["costing"] is None
    assert viewed.json()["lines"][0]["purchase_cost"] is None


def test_inactive_tinter_cannot_be_used_in_new_formula(client: TestClient) -> None:
    token = admin_token(client)
    tinter = _create_tinter(client, token, code="WT-880", status="inactive")
    created = client.post(
        "/api/v1/formulas",
        headers=auth_header(token),
        json={
            "car_brand": "Honda",
            "color_name": "Blocked Mix",
            "color_code": "BLK1",
            "version_date": "2026-12-18",
            "base_volume": 1,
            "status": "draft",
            "lines": [{"tinter_id": tinter["id"], "weight_g": 100}],
        },
    )
    assert created.status_code == 422


def test_editing_published_formula_creates_new_version(client: TestClient) -> None:
    token = admin_token(client)
    tinter = _create_tinter(client, token, code="WT-040", description="Crystal Binder")
    created = client.post(
        "/api/v1/formulas",
        headers=auth_header(token),
        json={
            "car_brand": "Honda",
            "color_name": "Crystal",
            "color_code": "040",
            "color_description": "Published formula",
            "version_date": "2026-12-18",
            "base_volume": 1,
            "status": "published",
            "lines": [{"tinter_id": tinter["id"], "weight_g": 250}],
        },
    )
    assert created.status_code == 201
    formula = created.json()
    detail = client.get(f"/api/v1/formulas/{formula['id']}", headers=auth_header(token)).json()
    updated = client.put(
        f"/api/v1/formulas/{formula['id']}",
        headers=auth_header(token),
        json={
            "car_brand": detail["car_brand"],
            "color_name": detail["color_name"],
            "color_code": detail["color_code"],
            "color_description": "Updated published formula",
            "version_date": "2026-12-18",
            "base_volume": detail["base_volume"],
            "status": "published",
            "lines": [
                {"tinter_id": line["tinter_id"], "weight_g": line["weight_g"]}
                for line in detail["lines"]
            ],
        },
    )
    assert updated.status_code == 200
    assert updated.json()["id"] != formula["id"]
    assert updated.json()["version"] == detail["version"] + 1

    history = client.get(
        f"/api/v1/formulas/{updated.json()['id']}/versions",
        headers=auth_header(token),
    )
    assert history.status_code == 200
    versions = {item["version"] for item in history.json()}
    assert detail["version"] in versions
    original = client.get(f"/api/v1/formulas/{formula['id']}", headers=auth_header(token))
    assert original.status_code == 200
    assert original.json()["color_description"] != "Updated published formula"


def test_sales_cannot_delete_formulas_or_approve_customers(client: TestClient) -> None:
    admin = admin_token(client)
    tinter = _create_tinter(client, admin, code="WT-DEL")
    created = client.post(
        "/api/v1/formulas",
        headers=auth_header(admin),
        json={
            "car_brand": "Suzuki",
            "color_name": "Guard",
            "color_code": "GD1",
            "version_date": "2026-12-18",
            "base_volume": 1,
            "status": "draft",
            "lines": [{"tinter_id": tinter["id"], "weight_g": 80}],
        },
    )
    assert created.status_code == 201
    sales = sales_token(client)
    deleted = client.delete(f"/api/v1/formulas/{created.json()['id']}", headers=auth_header(sales))
    assert deleted.status_code == 403

    customers = client.get("/api/v1/admin/customers", headers=auth_header(sales))
    assert customers.status_code == 403


def test_tinter_import_export_and_dashboard(client: TestClient) -> None:
    token = admin_token(client)
    _create_tinter(client, token, code="WT-EXP")
    exported = client.get("/api/v1/tinters/export", headers=auth_header(token))
    assert exported.status_code == 200
    assert "specific_gravity" in exported.text
    assert "description" in exported.text

    imported = client.post(
        "/api/v1/tinters/import",
        headers=auth_header(token),
        json={
            "csv_text": (
                "code,description,system_type,unit,ltr,specific_gravity,price,status\n"
                "WT-901,Import Blue,2K,LTR,1.00,1.38,2470,active\n"
            )
        },
    )
    assert imported.status_code == 200
    assert imported.json()["created"] == 1

    dashboard = client.get("/api/v1/dashboard", headers=auth_header(token))
    assert dashboard.status_code == 200
    assert dashboard.json()["total_tinters"] >= 1
    analytics = client.get("/api/v1/analytics", headers=auth_header(token))
    assert analytics.status_code == 200
    assert analytics.json()["sync_status"]["storage"] == "postgresql"


def test_cannot_mix_1k_and_2k_tinters_in_same_formula(client: TestClient) -> None:
    admin = admin_token(client)
    t1k = _create_tinter(client, admin, code="WT-1K1", description="1K Base", system_type="1K")
    t2k = _create_tinter(client, admin, code="WT-2K1", description="2K Base", system_type="2K")
    mixed = client.post(
        "/api/v1/formulas",
        headers=auth_header(admin),
        json={
            "car_brand": "Toyota",
            "color_name": "Invalid Mix",
            "color_code": "MIX-BAD",
            "version_date": "2026-12-21",
            "base_volume": 1,
            "status": "draft",
            "lines": [
                {"tinter_id": t1k["id"], "weight_g": 100},
                {"tinter_id": t2k["id"], "weight_g": 100},
            ],
        },
    )
    assert mixed.status_code == 422
    assert "1K and 2K" in mixed.json()["detail"]

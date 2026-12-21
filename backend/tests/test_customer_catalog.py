from fastapi.testclient import TestClient

from app.repositories.catalog_repository import catalog_repository

from tests.test_auth_flow import REGISTER_PAYLOAD, auth_header, login, register_customer
from tests.test_catalog import _create_tinter
from tests.test_staff_management import admin_token, sales_token


def approve_customer(client: TestClient) -> str:
    created = register_customer(client).json()
    admin = admin_token(client)
    approved = client.patch(
        f"/api/v1/admin/customers/{created['id']}/approve",
        headers=auth_header(admin),
    )
    assert approved.status_code == 200
    customer_login = login(client, REGISTER_PAYLOAD["email"], REGISTER_PAYLOAD["password"])
    assert customer_login.status_code == 200
    return customer_login.json()["access_token"]


def _publish_formula(client: TestClient, **overrides) -> dict:
    admin = admin_token(client)
    tinter = _create_tinter(
        client,
        admin,
        code=overrides.pop("tinter_code", "WT-040"),
        description=overrides.pop("tinter_description", "Crystal Binder"),
        specific_gravity=overrides.pop("specific_gravity", 1.2),
        price=overrides.pop("price", 1800),
    )
    payload = {
        "car_brand": "Honda",
        "color_name": "Crystal",
        "color_code": "040",
        "color_description": "Customer formula",
        "version_date": "2026-12-18",
        "base_volume": 1,
        "status": "published",
        "lines": [{"tinter_id": tinter["id"], "weight_g": 240}],
        **overrides,
    }
    created = client.post("/api/v1/formulas", headers=auth_header(admin), json=payload)
    assert created.status_code == 201, created.text
    return created.json()


def test_pending_customer_cannot_search_shades(client: TestClient) -> None:
    register_customer(client)
    pending = login(client, REGISTER_PAYLOAD["email"], REGISTER_PAYLOAD["password"])
    assert pending.status_code == 403


def test_customer_shade_search_formula_scale_and_pdf(client: TestClient) -> None:
    _publish_formula(client)
    token = approve_customer(client)
    search = client.get("/api/v1/customer/shades?search=Crystal", headers=auth_header(token))
    assert search.status_code == 200
    payload = search.json()
    assert payload["total"] >= 1
    shade = payload["items"][0]
    assert shade["car_brand"]
    assert shade["color_code"]
    assert "Honda" in shade["car_brand"] or "Crystal" in shade["color_name"]

    brand = client.get("/api/v1/customer/shades?brand=Honda", headers=auth_header(token))
    assert brand.status_code == 200
    assert all(item["car_brand"] == "Honda" for item in brand.json()["items"])

    catalogue = client.get("/api/v1/customer/tinters?search=Crystal", headers=auth_header(token))
    assert catalogue.status_code == 200
    assert catalogue.json()["total"] >= 1
    assert "price" not in catalogue.json()["items"][0]
    assert "purchase_rate" not in catalogue.json()["items"][0]
    assert catalogue.json()["items"][0]["selling_price_per_liter"] > 0

    formula = client.get(f"/api/v1/customer/formulas/{shade['id']}", headers=auth_header(token))
    assert formula.status_code == 200
    detail = formula.json()
    assert detail["lines"]
    assert detail["lines"][0]["purchase_rate"] is None
    assert detail["lines"][0]["purchase_cost"] is None
    assert detail["costing"]["purchase_cost"] is None
    assert detail["costing"]["selling_price"] > 0
    original_volume = detail["original_volume"]
    original_weight = detail["total_weight"]

    scaled = client.post(
        f"/api/v1/customer/formulas/{shade['id']}/scale",
        headers=auth_header(token),
        json={"target_volume": original_volume * 2},
    )
    assert scaled.status_code == 200
    scaled_payload = scaled.json()
    assert abs(scaled_payload["total_volume"] - (original_volume * 2)) < 0.001
    assert abs(scaled_payload["total_weight"] - (original_weight * 2)) < 0.01
    assert scaled_payload["lines"][0]["weight_g"] == round(detail["lines"][0]["weight_g"] * 2, 4)
    history_after_view = client.get("/api/v1/customer/history", headers=auth_header(token)).json()["total"]
    client.post(
        f"/api/v1/customer/formulas/{shade['id']}/scale",
        headers=auth_header(token),
        json={"target_volume": original_volume * 2},
    )
    history_after_scale = client.get("/api/v1/customer/history", headers=auth_header(token)).json()["total"]
    assert history_after_scale == history_after_view

    pdf = client.get(
        f"/api/v1/customer/formulas/{shade['id']}/pdf?target_volume={original_volume * 2}",
        headers=auth_header(token),
    )
    assert pdf.status_code == 200
    assert pdf.headers["content-type"].startswith("application/pdf")
    assert pdf.content.startswith(b"%PDF")
    assert b"Purchase cost" not in pdf.content


def test_customer_favorites_and_history_persist(client: TestClient) -> None:
    _publish_formula(client)
    token = approve_customer(client)
    shades = client.get("/api/v1/customer/shades?search=040", headers=auth_header(token)).json()["items"]
    formula_id = shades[0]["id"]

    saved = client.post(f"/api/v1/customer/favorites/{formula_id}", headers=auth_header(token))
    assert saved.status_code == 200
    assert saved.json()["is_favorite"] is True

    favorites = client.get("/api/v1/customer/favorites", headers=auth_header(token))
    assert favorites.status_code == 200
    assert any(item["id"] == formula_id for item in favorites.json()["items"])

    viewed = client.get(f"/api/v1/customer/formulas/{formula_id}", headers=auth_header(token))
    assert viewed.status_code == 200

    history = client.get("/api/v1/customer/history", headers=auth_header(token))
    assert history.status_code == 200
    assert history.json()["total"] >= 1

    dashboard = client.get("/api/v1/customer/dashboard", headers=auth_header(token))
    assert dashboard.status_code == 200
    assert dashboard.json()["favorite_count"] >= 1
    assert dashboard.json()["history_count"] >= 1

    removed = client.delete(f"/api/v1/customer/favorites/{formula_id}", headers=auth_header(token))
    assert removed.status_code == 200
    assert removed.json()["is_favorite"] is False


def test_customer_cannot_use_admin_catalog_mutations(client: TestClient) -> None:
    token = approve_customer(client)
    created = client.post(
        "/api/v1/tinters",
        headers=auth_header(token),
        json={
            "code": "WT-777",
            "description": "Blocked",
            "system_type": "2K",
            "unit": "LTR",
            "ltr": 1,
            "specific_gravity": 1.2,
            "price": 1300,
            "status": "active",
        },
    )
    admin_formulas = client.get("/api/v1/formulas", headers=auth_header(token))
    sales = sales_token(client)
    sales_search = client.get("/api/v1/customer/shades", headers=auth_header(sales))
    assert created.status_code == 403
    assert admin_formulas.status_code == 403
    assert sales_search.status_code == 403


def test_customer_custom_mix_uses_active_tinter_and_customer_pricing(client: TestClient) -> None:
    formula = _publish_formula(
        client,
        tinter_code="WT-CM01",
        tinter_description="Custom Mix Binder",
        specific_gravity=1.2,
        price=1800,
    )
    tinter_id = formula["lines"][0]["tinter_id"]
    token = approve_customer(client)
    payload = {
        "name": "Workshop repair mix",
        "lines": [{"tinter_id": tinter_id, "weight_g": 1200}],
    }

    created = client.post(
        "/api/v1/customer/custom-mixes",
        headers=auth_header(token),
        json=payload,
    )
    assert created.status_code == 201, created.text
    mix = created.json()
    expected_volume = 1200 / (1.2 * 1000)
    assert mix["total_weight"] == 1200
    assert mix["total_volume"] == round(expected_volume, 6)
    assert mix["estimated_cost"] == round(expected_volume * 1800, 2)
    assert mix["lines"][0]["selling_price_per_liter"] == 1800
    assert mix["lines"][0]["tinter_code"] == "WT-CM01"
    invalid_weight = client.post(
        "/api/v1/customer/custom-mixes",
        headers=auth_header(token),
        json={
            "name": "Invalid mix",
            "lines": [{"tinter_id": tinter_id, "weight_g": 0}],
        },
    )
    assert invalid_weight.status_code == 422
    duplicate_line = client.post(
        "/api/v1/customer/custom-mixes",
        headers=auth_header(token),
        json={
            "name": "Duplicate mix",
            "lines": [
                {"tinter_id": tinter_id, "weight_g": 10},
                {"tinter_id": tinter_id, "weight_g": 20},
            ],
        },
    )
    assert duplicate_line.status_code == 422

    listed = client.get("/api/v1/customer/custom-mixes", headers=auth_header(token))
    assert listed.status_code == 200
    assert listed.json()["total"] == 1
    loaded = client.get(
        f"/api/v1/customer/custom-mixes/{mix['id']}",
        headers=auth_header(token),
    )
    assert loaded.status_code == 200
    assert loaded.json()["lines"][0]["weight_g"] == 1200

    pdf = client.get(
        f"/api/v1/customer/custom-mixes/{mix['id']}/pdf",
        headers=auth_header(token),
    )
    assert pdf.status_code == 200
    assert pdf.content.startswith(b"%PDF")
    assert b"Purchase cost" not in pdf.content

    sales = sales_token(client)
    assert client.get(
        "/api/v1/customer/custom-mixes",
        headers=auth_header(sales),
    ).status_code == 403

    second_customer = register_customer(
        client,
        full_name="Second Custom Mix Customer",
        business_name="Second Workshop",
        mobile="03007654321",
        email="custom-mix-other@example.com",
    ).json()
    admin = admin_token(client)
    approved = client.patch(
        f"/api/v1/admin/customers/{second_customer['id']}/approve",
        headers=auth_header(admin),
    )
    assert approved.status_code == 200
    second_token = login(
        client,
        "custom-mix-other@example.com",
        REGISTER_PAYLOAD["password"],
    ).json()["access_token"]
    assert client.get(
        f"/api/v1/customer/custom-mixes/{mix['id']}",
        headers=auth_header(second_token),
    ).status_code == 404
    assert client.get(
        "/api/v1/customer/custom-mixes",
        headers=auth_header(second_token),
    ).json()["total"] == 0

    tinter = client.get(
        f"/api/v1/tinters/{tinter_id}",
        headers=auth_header(admin),
    ).json()
    tinter_payload = {
        key: tinter[key]
        for key in ("code", "description", "system_type", "unit", "ltr", "specific_gravity", "price", "status")
    }
    deactivate = client.put(
        f"/api/v1/tinters/{tinter_id}",
        headers=auth_header(admin),
        json={**tinter_payload, "status": "inactive"},
    )
    assert deactivate.status_code == 200
    try:
        inactive_create = client.post(
            "/api/v1/customer/custom-mixes",
            headers=auth_header(token),
            json={
                "name": "Inactive tinter mix",
                "lines": [{"tinter_id": tinter_id, "weight_g": 10}],
            },
        )
        assert inactive_create.status_code == 422
    finally:
        restore = client.put(
            f"/api/v1/tinters/{tinter_id}",
            headers=auth_header(admin),
            json=tinter_payload,
        )
        assert restore.status_code == 200

    updated = client.put(
        f"/api/v1/customer/custom-mixes/{mix['id']}",
        headers=auth_header(token),
        json={
            **payload,
            "lines": [{"tinter_id": tinter_id, "weight_g": 600}],
        },
    )
    assert updated.status_code == 200
    assert updated.json()["total_weight"] == 600

    removed = client.delete(
        f"/api/v1/customer/custom-mixes/{mix['id']}",
        headers=auth_header(token),
    )
    assert removed.status_code == 204
    assert client.get(
        f"/api/v1/customer/custom-mixes/{mix['id']}",
        headers=auth_header(token),
    ).status_code == 404


def test_draft_shades_are_hidden_from_customers(client: TestClient) -> None:
    admin = admin_token(client)
    tinter = _create_tinter(client, admin, code="WT-DRF", description="Draft Binder")
    created = client.post(
        "/api/v1/formulas",
        headers=auth_header(admin),
        json={
            "car_brand": "Toyota",
            "color_name": "Gravity",
            "color_code": "GRV",
            "version_date": "2026-12-18",
            "base_volume": 1,
            "status": "draft",
            "lines": [{"tinter_id": tinter["id"], "weight_g": 90}],
        },
    )
    assert created.status_code == 201
    token = approve_customer(client)
    drafts = client.get("/api/v1/customer/shades?search=Gravity", headers=auth_header(token))
    assert drafts.status_code == 200
    assert drafts.json()["total"] == 0


def test_demo_tinters_and_shades_are_hidden_from_customers(client: TestClient) -> None:
    formula = _publish_formula(
        client,
        tinter_code="WT-DEMO",
        tinter_description="Demo Binder",
        color_name="Demo Shade",
        color_code="DEMO",
    )
    token = approve_customer(client)
    tinter_id = formula["lines"][0]["tinter_id"]
    tinter = catalog_repository.get_tinter(tinter_id)
    assert tinter is not None
    tinter.is_demo = True
    catalog_repository.save_tinter(tinter)

    customer_tinters = client.get(
        "/api/v1/customer/tinters?search=WT-DEMO",
        headers=auth_header(token),
    )
    assert customer_tinters.status_code == 200
    assert customer_tinters.json()["total"] == 0
    assert client.get(
        f"/api/v1/customer/shades?search={formula['color_code']}",
        headers=auth_header(token),
    ).json()["total"] == 0
    assert client.get(
        f"/api/v1/customer/formulas/{formula['id']}",
        headers=auth_header(token),
    ).status_code == 404
    assert client.post(
        "/api/v1/customer/custom-mixes",
        headers=auth_header(token),
        json={
            "name": "Demo tinter mix",
            "lines": [{"tinter_id": tinter_id, "weight_g": 1}],
        },
    ).status_code == 422

    tinter.is_demo = False
    catalog_repository.save_tinter(tinter)
    saved_formula = catalog_repository.get_formula(formula["id"])
    assert saved_formula is not None
    saved_formula.is_demo = True
    catalog_repository.save_formula(saved_formula)
    assert client.get(
        f"/api/v1/customer/shades?search={formula['color_code']}",
        headers=auth_header(token),
    ).json()["total"] == 0
    assert client.get(
        f"/api/v1/customer/formulas/{formula['id']}",
        headers=auth_header(token),
    ).status_code == 404

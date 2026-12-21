import json
import urllib.error
import urllib.request

BASE = "http://127.0.0.1:8001"


def request(method, path, token=None, payload=None):
    data = None if payload is None else json.dumps(payload).encode("utf-8")
    headers = {"Accept": "application/json"}
    if payload is not None:
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as response:
            body = response.read()
            return response.status, json.loads(body.decode("utf-8")) if body else None
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8")
        try:
            parsed = json.loads(body)
        except json.JSONDecodeError:
            parsed = {"detail": body}
        return exc.code, parsed


def login(email, password):
    status, payload = request("POST", "/api/v1/auth/login", payload={"identifier": email, "password": password})
    if status != 200:
        raise SystemExit(f"login failed for {email}: {status} {payload}")
    return payload["access_token"]


def main():
    admin = login("admin@watanpaint.com", "Admin@123")
    sales = login("sales@watanpaint.com", "Sales@123")
    code = "QA-TINTER-918"
    payload = {
        "code": code,
        "description": "QA Verification White",
        "unit": "GLN",
        "ltr": 3.6,
        "specific_gravity": 1.18,
        "price": 1500.5,
        "status": "active",
    }
    status, created = request("POST", "/api/v1/tinters", admin, payload)
    print("create", status, created.get("code"), created.get("description"), created.get("unit"), created.get("ltr"), created.get("specific_gravity"), created.get("price"))
    if status == 409:
        listed = request("GET", f"/api/v1/tinters?search={code}", admin)[1]
        created = next(item for item in listed["items"] if item["code"] == code)

    dup_status, _ = request("POST", "/api/v1/tinters", admin, payload)
    print("duplicate", dup_status)

    search_status, searched = request("GET", "/api/v1/tinters?search=Verification&unit=GLN&status=active", admin)
    print("search", search_status, searched["total"])

    sales_status, sales_list = request("GET", f"/api/v1/tinters?search={code}", sales)
    sales_item = sales_list["items"][0]
    print("sales_price", sales_status, sales_item.get("price"), "purchase", sales_item.get("purchase_rate"))

    update_status, updated = request(
        "PUT",
        f"/api/v1/tinters/{created['id']}",
        admin,
        {**payload, "description": "QA Verification White Updated", "price": 1600.25},
    )
    print("update", update_status, updated.get("description"), updated.get("price"))

    formula_status, formula = request(
        "POST",
        "/api/v1/formulas",
        admin,
        {
            "car_brand": "Toyota",
            "color_name": "QA White",
            "color_code": "QA918",
            "version_date": "2026-12-18",
            "base_volume": 1,
            "status": "published",
            "lines": [{"tinter_id": created["id"], "weight_g": 1180}],
        },
    )
    expected_volume = round(1180 / (1.18 * 1000), 6)
    expected_price = round(expected_volume * 1600.25, 2)
    print(
        "formula",
        formula_status,
        formula.get("lines", [{}])[0].get("volume_l") if formula_status == 201 else formula,
        formula.get("costing", {}).get("selling_price") if formula_status == 201 else None,
        "expected",
        expected_volume,
        expected_price,
    )

    sales_formula_status, sales_formula = request("GET", f"/api/v1/formulas/{formula['id']}", sales)
    print("sales_costing", sales_formula_status, sales_formula.get("costing"), sales_formula.get("lines", [{}])[0].get("purchase_cost"))

    deactivate_status, _ = request(
        "PUT",
        f"/api/v1/tinters/{created['id']}",
        admin,
        {**payload, "description": "QA Verification White Updated", "price": 1600.25, "status": "inactive"},
    )
    blocked_status, blocked = request(
        "POST",
        "/api/v1/formulas",
        admin,
        {
            "car_brand": "Honda",
            "color_name": "QA Blocked",
            "color_code": "QA919",
            "version_date": "2026-12-18",
            "base_volume": 1,
            "status": "draft",
            "lines": [{"tinter_id": created["id"], "weight_g": 100}],
        },
    )
    print("inactive_create", deactivate_status, blocked_status, blocked)

    delete_formula_status, _ = request("DELETE", f"/api/v1/formulas/{formula['id']}", admin)
    print("delete_formula", delete_formula_status)
    delete_tinter_status, _ = request("DELETE", f"/api/v1/tinters/{created['id']}", admin)
    print("delete_tinter", delete_tinter_status)

    leftover_status, leftover = request("GET", f"/api/v1/tinters?search={code}", admin)
    print("leftover", leftover_status, leftover["total"])


if __name__ == "__main__":
    main()

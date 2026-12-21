import json
import urllib.error
import urllib.request

BASE = "http://127.0.0.1:8001"
EMAIL = "qa.sync.918@example.com"
PASSWORD = "Secret123"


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


def login(identifier, password):
    status, payload = request("POST", "/api/v1/auth/login", payload={"identifier": identifier, "password": password})
    return status, payload


def main():
    admin_status, admin_login = login("admin@watanpaint.com", "Admin@123")
    if admin_status != 200:
        raise SystemExit(f"admin login failed: {admin_status}")
    admin = admin_login["access_token"]

    register_status, registered = request(
        "POST",
        "/api/v1/auth/register",
        payload={
            "full_name": "QA Sync Customer",
            "business_name": "QA Sync Motors",
            "mobile": "03009991818",
            "email": EMAIL,
            "password": PASSWORD,
            "confirm_password": PASSWORD,
        },
    )
    print("register", register_status, registered.get("id") if isinstance(registered, dict) else registered)
    customer_id = registered.get("id") if isinstance(registered, dict) else None
    if register_status == 409 or not customer_id:
        customers = request("GET", "/api/v1/admin/customers?search=QA%20Sync", admin)[1]
        match = next((item for item in customers.get("items", []) if item.get("email") == EMAIL), None)
        customer_id = match["id"] if match else None
    if not customer_id:
        raise SystemExit("could not resolve verification customer")

    approve_status, _ = request("PATCH", f"/api/v1/admin/customers/{customer_id}/approve", admin)
    print("approve", approve_status)

    customer_status, customer_login = login(EMAIL, PASSWORD)
    print("customer_login", customer_status)
    token = customer_login["access_token"]

    tinters_status, tinters = request("GET", "/api/v1/customer/tinters?search=QA-UI-918", token)
    item = (tinters.get("items") or [{}])[0]
    print(
        "customer_tinters",
        tinters_status,
        tinters.get("total"),
        item.get("code"),
        "price" in item,
        "purchase_rate" in item,
        item.get("specific_gravity"),
    )

    shades_status, shades = request("GET", "/api/v1/customer/shades?search=UI918", token)
    print("customer_shades", shades_status, shades.get("total"))
    if shades.get("items"):
        formula_id = shades["items"][0]["id"]
        formula_status, formula = request("GET", f"/api/v1/customer/formulas/{formula_id}", token)
        line = formula["lines"][0]
        print(
            "customer_formula",
            formula_status,
            formula.get("total_volume"),
            line.get("purchase_rate"),
            line.get("purchase_cost"),
            formula.get("costing", {}).get("purchase_cost"),
            formula.get("costing", {}).get("selling_price"),
            line.get("specific_gravity"),
        )

    block_status, _ = request("PATCH", f"/api/v1/admin/customers/{customer_id}/block", admin)
    print("block", block_status)


if __name__ == "__main__":
    main()

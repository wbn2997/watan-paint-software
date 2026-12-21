# WATAN Backend

FastAPI authentication and customer-approval API for the WATAN Auto Refinish Paint platform.

## Storage limitation

Authentication and catalogue data still use the in-memory repositories. SQLAlchemy, Alembic, and a PostgreSQL health check are configured for the upcoming database integration. Do not run migrations until that phase begins.

Passwords are hashed with bcrypt. Authentication uses JWT bearer tokens. Plaintext passwords are never stored or returned.

## Setup

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

## Run

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8001
```

Health check: [http://localhost:8001/health](http://localhost:8001/health)

Database health check: [http://localhost:8001/health/db](http://localhost:8001/health/db)

Interactive docs: [http://localhost:8001/docs](http://localhost:8001/docs)

## Seeded staff accounts

- Admin: `admin@watanpaint.com` / `Admin@123`
- Sales: `sales@watanpaint.com` / `Sales@123`

## Main endpoints

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `GET /api/v1/auth/me`
- `POST /api/v1/auth/forgot-password`
- `GET /api/v1/admin/customers`
- `GET /api/v1/admin/customers/pending`
- `GET /api/v1/admin/customers/{customer_id}`
- `PATCH /api/v1/admin/customers/{customer_id}/approve`
- `PATCH /api/v1/admin/customers/{customer_id}/reject`
- `PATCH /api/v1/admin/customers/{customer_id}/block`
- `PATCH /api/v1/admin/customers/{customer_id}/unblock`

Admin routes require an Admin JWT. Sales accounts cannot approve or manage customers.

Forgot-password always returns the same message so the API does not reveal whether an email is registered. In this development phase the recovery token is stored in memory only.

## Tests

```bash
.venv\Scripts\python.exe -m pytest -q
```

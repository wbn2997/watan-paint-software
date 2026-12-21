import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db.session import SessionLocal
from app.main import app
from app.models.accounts import UserAccount
from app.repositories.catalog_repository import catalog_repository

PRESERVED_EMAILS = {"admin@watanpaint.com", "sales@watanpaint.com"}

# These tests DELETE every catalogue row and every user except the preserved staff accounts.
# Only run them against a disposable test database.
if os.getenv("WATAN_ALLOW_DESTRUCTIVE_TESTS") != "1":
    pytest.exit(
        "Refusing to run: tests wipe catalogue and customer data. Point DATABASE_URL at a "
        "disposable database and set WATAN_ALLOW_DESTRUCTIVE_TESTS=1.",
        returncode=2,
    )


def cleanup_test_users() -> None:
    if SessionLocal is None:
        raise RuntimeError("Database is not configured.")
    db = SessionLocal()
    try:
        extras = db.scalars(select(UserAccount).where(UserAccount.email.notin_(PRESERVED_EMAILS))).all()
        for account in extras:
            db.delete(account)
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


@pytest.fixture(autouse=True)
def reset_store() -> None:
    catalog_repository.reset()
    cleanup_test_users()
    yield
    cleanup_test_users()


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)

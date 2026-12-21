from collections.abc import Generator
from urllib.parse import quote, unquote

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings


def normalize_database_url(raw_url: str) -> str:
    """Encode credentials so reserved password characters do not break URL parsing."""
    value = (raw_url or "").strip()
    if not value or "://" not in value or "@" not in value:
        return value

    scheme, rest = value.split("://", 1)
    credentials, hostpart = rest.rsplit("@", 1)
    if ":" not in credentials:
        return value

    username, password = credentials.split(":", 1)
    encoded_user = quote(unquote(username), safe="")
    encoded_password = quote(unquote(password), safe="")
    return f"{scheme}://{encoded_user}:{encoded_password}@{hostpart}"


def get_sqlalchemy_url() -> str:
    return normalize_database_url(settings.database_url)


def _connect_args(url: str) -> dict:
    if url.startswith("postgresql"):
        return {"sslmode": "require", "connect_timeout": 10}
    return {}


def create_db_engine() -> Engine | None:
    url = get_sqlalchemy_url()
    if not url:
        return None
    return create_engine(
        url,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=5,
        echo=False,
        connect_args=_connect_args(url),
    )


engine = create_db_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine) if engine else None


def get_db() -> Generator[Session, None, None]:
    if SessionLocal is None:
        raise RuntimeError("Database is not configured.")
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

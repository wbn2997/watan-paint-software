from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import settings
from app.db.session import engine
from app.schemas.health import DatabaseHealthResponse, HealthResponse


def get_health_status() -> HealthResponse:
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=settings.app_version,
    )


def get_database_health() -> DatabaseHealthResponse:
    if engine is None:
        return DatabaseHealthResponse(
            status="error",
            connected=False,
            database="postgresql",
        )
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
            server_version = connection.execute(text("SHOW server_version")).scalar()
        return DatabaseHealthResponse(
            status="ok",
            connected=True,
            database="postgresql",
            server_version=str(server_version) if server_version else None,
        )
    except SQLAlchemyError:
        return DatabaseHealthResponse(
            status="error",
            connected=False,
            database="postgresql",
        )

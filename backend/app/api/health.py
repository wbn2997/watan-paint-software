from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.schemas.health import DatabaseHealthResponse, HealthResponse
from app.services.health import get_database_health, get_health_status

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    return get_health_status()


@router.get("/health/db", response_model=DatabaseHealthResponse)
def database_health_check() -> JSONResponse:
    payload = get_database_health()
    return JSONResponse(
        status_code=200 if payload.connected else 503,
        content=payload.model_dump(),
    )

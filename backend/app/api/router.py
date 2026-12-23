from fastapi import APIRouter

from app.api.health import router as health_router
from app.api.routes.admin import router as admin_router
from app.api.routes.analytics import router as analytics_router
from app.api.routes.audit import router as audit_router
from app.api.routes.auth import router as auth_router
from app.api.routes.brands import router as brands_router
from app.api.routes.customer_catalog import router as customer_catalog_router
from app.api.routes.customers import router as customers_router
from app.api.routes.formulas import router as formulas_router
from app.api.routes.ops_customers import router as ops_customers_router
from app.api.routes.staff import router as staff_router
from app.api.routes.tinters import router as tinters_router
from app.core.config import settings

api_router = APIRouter()
api_router.include_router(health_router)

v1_router = APIRouter(prefix=settings.api_prefix)
v1_router.include_router(auth_router)
v1_router.include_router(customers_router)
v1_router.include_router(customer_catalog_router)
v1_router.include_router(admin_router)
v1_router.include_router(staff_router)
v1_router.include_router(brands_router)
v1_router.include_router(tinters_router)
v1_router.include_router(formulas_router)
v1_router.include_router(analytics_router)
v1_router.include_router(audit_router)
v1_router.include_router(ops_customers_router)
api_router.include_router(v1_router)

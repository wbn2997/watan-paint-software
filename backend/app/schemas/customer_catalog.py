from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.catalog import CustomerCustomMixPublic, FormulaPublic


class ShadeSummary(BaseModel):
    id: str
    name: str
    car_brand: str
    color_name: str
    color_code: str
    system_type: str | None = None
    color_description: str
    color_hex: str
    version: int
    version_date: str
    total_volume: float
    total_weight: float
    tinter_count: int
    is_favorite: bool = False


class ShadeListResponse(BaseModel):
    items: list[ShadeSummary]
    total: int
    page: int
    page_size: int
    brands: list[str]


class ScaleFormulaRequest(BaseModel):
    target_volume: float = Field(gt=0, le=100)


class FavoriteResponse(BaseModel):
    formula_id: str
    is_favorite: bool


class FavoriteTinterResponse(BaseModel):
    tinter_id: str
    is_favorite: bool


class HistoryItem(BaseModel):
    id: str
    formula: ShadeSummary
    target_volume: float
    viewed_at: datetime


class HistoryListResponse(BaseModel):
    items: list[HistoryItem]
    created_formulas: list[CustomerCustomMixPublic] = []
    total: int


class ClearHistoryResponse(BaseModel):
    cleared_views: int
    cleared_formula_entries: int
    message: str


class CustomerDashboardResponse(BaseModel):
    welcome_name: str
    recent_formulas: list[ShadeSummary]
    favorite_formulas: list[ShadeSummary]
    history_count: int
    favorite_count: int
    favorite_tinter_count: int = 0


class CustomerFormulaResponse(FormulaPublic):
    is_favorite: bool = False
    target_volume: float
    original_volume: float

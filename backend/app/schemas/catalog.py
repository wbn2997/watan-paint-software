import re
from datetime import datetime
from decimal import Decimal
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator, model_validator


def normalize_tinter_unit(value: str) -> str:
    cleaned = value.strip().upper()
    if cleaned in {"L", "LTR", "LITER", "LITRE"}:
        return "LTR"
    if cleaned in {"GLN", "GAL", "GALLON"}:
        return "GLN"
    return cleaned


def normalize_system_type(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = str(value).strip().upper()
    if not cleaned:
        return None
    if cleaned in {"1K", "2K"}:
        return cleaned
    return cleaned


class TinterWrite(BaseModel):
    code: str = Field(min_length=1, max_length=32)
    description: str = Field(min_length=2, max_length=160)
    brand: str = Field(default="WATAN", min_length=2, max_length=80)
    system_type: Literal["1K", "2K"]
    unit: Literal["GLN", "LTR"]
    ltr: Decimal = Field(gt=0, le=100, decimal_places=3)
    specific_gravity: Decimal = Field(gt=0, le=5, decimal_places=4)
    price: Decimal = Field(ge=0, decimal_places=2)
    status: Literal["active", "inactive"] = "active"

    @model_validator(mode="before")
    @classmethod
    def accept_legacy_payload(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return data
        payload = dict(data)
        if not str(payload.get("description") or "").strip() and payload.get("name"):
            payload["description"] = payload["name"]
        if not str(payload.get("brand") or "").strip():
            payload["brand"] = "WATAN"
        if payload.get("price") is None and payload.get("selling_rate") is not None:
            payload["price"] = payload["selling_rate"]
        if payload.get("unit"):
            payload["unit"] = normalize_tinter_unit(str(payload["unit"]))
        if payload.get("system_type") is not None:
            payload["system_type"] = normalize_system_type(payload.get("system_type"))
        if payload.get("ltr") in (None, ""):
            payload["ltr"] = 3.6 if payload.get("unit") == "GLN" else 1.0
        return payload

    @field_validator("code", "description", "brand")
    @classmethod
    def strip_required(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("This field is required.")
        return cleaned

    @field_validator("code", "brand")
    @classmethod
    def normalize_upper(cls, value: str) -> str:
        return value.strip().upper()


class TinterPublic(BaseModel):
    id: str
    code: str
    description: str
    name: str
    system_type: Literal["1K", "2K"] | None = None
    needs_classification: bool = False
    unit: str
    ltr: float
    specific_gravity: float
    price: float | None = None
    purchase_rate: float | None = None
    selling_rate: float | None = None
    brand: str = "WATAN"
    brand_id: str | None = None
    category: str = "Solid"
    status: str
    is_demo: bool
    created_at: datetime
    updated_at: datetime


class TinterListResponse(BaseModel):
    items: list[TinterPublic]
    total: int
    page: int
    page_size: int
    units: list[str]
    system_types: list[str] = ["1K", "2K"]
    unclassified_count: int = 0
    brands: list[str] = []
    categories: list[str] = []


class CustomerTinterPublic(BaseModel):
    id: str
    code: str
    description: str
    brand: str = "WATAN"
    system_type: Literal["1K", "2K"] | None = None
    unit: str
    ltr: float
    specific_gravity: float
    status: str
    selling_price_per_liter: float
    is_favorite: bool = False


class CustomerTinterListResponse(BaseModel):
    items: list[CustomerTinterPublic]
    total: int
    page: int
    page_size: int
    units: list[str]
    system_types: list[str] = ["1K", "2K"]


class CustomerCustomMixLineWrite(BaseModel):
    tinter_id: str
    weight_g: float = Field(gt=0, le=1000000)


class CustomerCustomMixWrite(BaseModel):
    name: str = Field(default="Custom mix", min_length=2, max_length=120)
    lines: list[CustomerCustomMixLineWrite] = Field(min_length=1, max_length=100)

    @field_validator("name")
    @classmethod
    def strip_mix_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Mix name must be at least 2 characters.")
        return cleaned


class CustomerCustomMixLinePublic(BaseModel):
    tinter_id: str
    tinter_code: str
    tinter_description: str
    system_type: Literal["1K", "2K"] | None = None
    unit: str
    ltr: float
    specific_gravity: float
    weight_g: float
    volume_l: float
    selling_price_per_liter: float
    estimated_cost: float


class CustomerCustomMixPublic(BaseModel):
    id: str
    name: str
    system_type: Literal["1K", "2K"] | None = None
    is_favorite: bool = False
    total_weight: float
    total_volume: float
    estimated_cost: float
    created_at: datetime
    updated_at: datetime
    lines: list[CustomerCustomMixLinePublic]


class CustomerCustomMixListResponse(BaseModel):
    items: list[CustomerCustomMixPublic]
    total: int


class TinterImportRequest(BaseModel):
    csv_text: str = Field(min_length=8)


class TinterImportFieldChange(BaseModel):
    field: str
    label: str
    before: Any = None
    after: Any = None


class TinterImportRowPreview(BaseModel):
    row_number: int
    action: Literal["insert", "update", "unchanged", "invalid"]
    code: str = ""
    brand: str = ""
    system_type: str | None = None
    description: str = ""
    price: float | None = None
    existing_id: str | None = None
    changes: list[TinterImportFieldChange] = []
    error: str | None = None


class TinterImportResult(BaseModel):
    created: int = 0
    updated: int = 0
    unchanged: int = 0
    skipped: int = 0
    failed: int = 0
    dry_run: bool = False
    errors: list[str] = []
    rows: list[TinterImportRowPreview] = []


class FormulaLineWrite(BaseModel):
    tinter_id: str
    weight_g: float = Field(gt=0)


class FormulaWrite(BaseModel):
    car_brand: str = Field(min_length=2, max_length=80)
    color_name: str = Field(min_length=2, max_length=80)
    color_code: str = Field(min_length=1, max_length=40)
    system_type: Literal["1K", "2K"] | None = None
    color_description: str = Field(default="", max_length=400)
    color_hex: str = Field(default="#3DDC55", min_length=4, max_length=7)
    version_date: str = Field(min_length=8, max_length=20)
    base_volume: float = Field(gt=0, le=100)
    discount_percent: float = Field(default=0.0, ge=0.0, le=100.0)
    status: Literal["draft", "published"] = "draft"
    lines: list[FormulaLineWrite] = Field(min_length=1)

    @field_validator("car_brand", "color_name", "color_code")
    @classmethod
    def strip_required(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("This field is required.")
        return cleaned

    @field_validator("system_type", mode="before")
    @classmethod
    def clean_system_type(cls, value: Any) -> Any:
        return normalize_system_type(value)

    @field_validator("color_hex")
    @classmethod
    def validate_color_hex(cls, value: str) -> str:
        cleaned = value.strip()
        if not re.fullmatch(r"#[0-9A-Fa-f]{6}", cleaned):
            raise ValueError("Color swatch must be a hex value such as #3DDC55.")
        return cleaned.upper()


class FormulaLinePublic(BaseModel):
    tinter_id: str
    tinter_code: str
    tinter_name: str
    brand: str = "WATAN"
    system_type: Literal["1K", "2K"] | None = None
    unit: str = "LTR"
    ltr: float = 1.0
    specific_gravity: float
    weight_g: float
    volume_l: float
    price: float | None = None
    purchase_rate: float | None = None
    selling_rate: float | None = None
    purchase_cost: float | None = None
    selling_amount: float | None = None


class FormulaCosting(BaseModel):
    purchase_cost: float | None = None
    selling_price: float
    profit: float | None = None
    profit_margin: float | None = None
    discount_percent: float | None = None
    discount_amount: float | None = None
    final_selling_price: float | None = None
    profit_after_discount: float | None = None
    profit_margin_after_discount: float | None = None


class FormulaPublic(BaseModel):
    id: str
    family_id: str
    name: str
    car_brand: str
    color_name: str
    color_code: str
    system_type: Literal["1K", "2K"] | None = None
    color_description: str
    color_hex: str = "#3DDC55"
    version: int
    version_date: str
    base_volume: float
    status: str
    total_weight: float
    total_volume: float
    tinter_count: int
    is_demo: bool
    created_at: datetime
    updated_at: datetime
    lines: list[FormulaLinePublic] = []
    costing: FormulaCosting | None = None


class FormulaListResponse(BaseModel):
    items: list[FormulaPublic]
    total: int
    page: int
    page_size: int
    brands: list[str]
    system_types: list[str] = ["1K", "2K"]


class DashboardResponse(BaseModel):
    generated_at: datetime
    date_range_days: int = 30
    total_customers: int
    pending_customers: int
    active_customers: int
    rejected_customers: int = 0
    blocked_customers: int = 0
    total_tinters: int
    active_tinters: int
    total_formulas: int
    published_formulas: int
    draft_formulas: int = 0
    total_formula_downloads: int
    total_formula_searches: int
    recent_customers: list[dict]
    recent_formulas: list[FormulaPublic]
    recent_tinters: list[TinterPublic]
    formula_activity: list[dict]
    customer_status_distribution: list[dict] = []
    customer_registration_trends: list[dict] = []
    tinter_brand_distribution: list[dict] = []
    tinter_system_distribution: list[dict] = []
    formula_trends: list[dict] = []
    recent_activity: list[dict] = []


class AnalyticsResponse(BaseModel):
    formula_searches: int
    formula_downloads: int
    active_customers: int
    most_searched_shades: list[dict]
    most_downloaded_formulas: list[dict]
    recent_activity: list[dict]
    sync_status: dict
    live_events: int

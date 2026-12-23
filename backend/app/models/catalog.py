from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Literal
from uuid import uuid4

TinterStatus = Literal["active", "inactive"]
FormulaStatus = Literal["draft", "published"]
TinterUnit = Literal["GLN", "LTR"]
TinterSystemType = Literal["1K", "2K"]


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


@dataclass
class Tinter:
    code: str
    description: str
    unit: str
    ltr: float
    specific_gravity: float
    price: float
    system_type: TinterSystemType | None = None
    purchase_rate: float = 0.0
    selling_rate: float = 0.0
    brand: str = "WATAN"
    brand_id: str | None = None
    category: str = "Solid"
    status: TinterStatus = "active"
    is_demo: bool = False
    id: str = field(default_factory=lambda: str(uuid4()))
    created_at: datetime = field(default_factory=utc_now)
    updated_at: datetime = field(default_factory=utc_now)

    @property
    def name(self) -> str:
        return self.description


@dataclass
class FormulaLine:
    tinter_id: str
    weight_g: float


@dataclass
class Formula:
    name: str
    car_brand: str
    color_name: str
    color_code: str
    color_description: str
    version: int
    version_date: str
    base_volume: float
    status: FormulaStatus
    lines: list[FormulaLine]
    discount_percent: float = 0.0
    system_type: TinterSystemType | None = None
    family_id: str = field(default_factory=lambda: str(uuid4()))
    created_by: str = ""
    is_demo: bool = False
    color_hex: str = "#3DDC55"
    id: str = field(default_factory=lambda: str(uuid4()))
    created_at: datetime = field(default_factory=utc_now)
    updated_at: datetime = field(default_factory=utc_now)


@dataclass
class ActivityEvent:
    event_type: str
    label: str
    actor_role: str
    is_demo: bool = False
    id: str = field(default_factory=lambda: str(uuid4()))
    created_at: datetime = field(default_factory=utc_now)

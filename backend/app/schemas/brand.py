from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator


class BrandWrite(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    status: Literal["active", "inactive"] = "active"

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value: str) -> str:
        cleaned = value.strip().upper()
        if len(cleaned) < 2:
            raise ValueError("Brand name must be at least 2 characters.")
        return cleaned


class BrandPublic(BaseModel):
    id: str
    name: str
    status: Literal["active", "inactive"]
    tinter_count: int = 0
    created_at: datetime
    updated_at: datetime


class BrandListResponse(BaseModel):
    items: list[BrandPublic]
    total: int

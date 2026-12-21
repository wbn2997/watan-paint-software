from datetime import datetime

from pydantic import BaseModel, EmailStr, Field


class CustomerPublic(BaseModel):
    id: str
    email: EmailStr
    role: str
    status: str
    full_name: str
    business_name: str
    mobile: str
    rejection_reason: str | None = None
    created_at: datetime
    updated_at: datetime


class CustomerListResponse(BaseModel):
    items: list[CustomerPublic]
    total: int
    page: int
    page_size: int


class RejectCustomerRequest(BaseModel):
    reason: str = Field(min_length=3, max_length=300)

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator


class StaffPublic(BaseModel):
    id: str
    email: EmailStr
    role: str
    status: str
    full_name: str
    created_at: datetime
    updated_at: datetime


class StaffListResponse(BaseModel):
    items: list[StaffPublic]
    total: int


class CreateStaffRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str | None = None
    invitation: bool = False
    role: Literal["accounts", "sales"] = "sales"

    @field_validator("full_name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Enter the staff member's full name.")
        return cleaned

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str | None) -> str | None:
        if value is None or value == "":
            return None
        if len(value) < 8 or len(value) > 72:
            raise ValueError("Password must be between 8 and 72 characters.")
        return value

    @model_validator(mode="after")
    def require_password_or_invitation(self) -> "CreateStaffRequest":
        if self.invitation:
            return self
        if not self.password:
            raise ValueError("Set a password or create the account with an invitation.")
        return self


class UpdateStaffRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=80)
    email: EmailStr | None = None
    role: Literal["accounts", "sales"] | None = None

    @field_validator("full_name")
    @classmethod
    def strip_name(cls, value: str | None) -> str | None:
        if value is None:
            return value
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Enter the staff member's full name.")
        return cleaned


class ResetStaffPasswordRequest(BaseModel):
    password: str | None = None
    invitation: bool = False

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str | None) -> str | None:
        if value is None or value == "":
            return None
        if len(value) < 8 or len(value) > 72:
            raise ValueError("Password must be between 8 and 72 characters.")
        return value

    @model_validator(mode="after")
    def require_password_or_invitation(self) -> "ResetStaffPasswordRequest":
        if self.invitation:
            return self
        if not self.password:
            raise ValueError("Set a new password or issue a temporary invitation password.")
        return self


class StaffMutationResponse(BaseModel):
    user: StaffPublic
    temporary_password: str | None = None

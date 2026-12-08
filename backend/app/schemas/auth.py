from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field

Role = Literal["voter", "observer", "admin"]


class UserOut(BaseModel):
    """Matches #/components/schemas/User in openapi.yaml."""

    id: str
    email: EmailStr
    role: Role
    polling_unit_code: str | None = None
    can_second_review: bool = False
    created_at: datetime


class SignupRequest(BaseModel):
    """Matches #/components/schemas/SignupRequest in openapi.yaml."""

    email: EmailStr
    password: str = Field(min_length=8)
    role: Role = "voter"
    polling_unit_code: str | None = None


class LoginRequest(BaseModel):
    """Matches #/components/schemas/LoginRequest in openapi.yaml."""

    email: EmailStr
    password: str


class AuthResponse(BaseModel):
    """Matches #/components/schemas/AuthResponse in openapi.yaml."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"
    user: UserOut

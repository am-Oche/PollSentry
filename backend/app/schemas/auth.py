from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, EmailStr, Field, StringConstraints, model_validator

Role = Literal["voter", "observer", "admin"]
ObserverStatus = Literal["none", "pending", "approved", "declined"]
FullName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)
]
PollingUnitCode = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)
]
EmailOtpCode = Annotated[
    str, StringConstraints(strip_whitespace=True, pattern=r"^\d{6}$")
]


class UserOut(BaseModel):
    """Matches #/components/schemas/User in openapi.yaml."""

    id: str
    email: EmailStr
    full_name: str | None = None
    role: Role
    polling_unit_code: str | None = None
    can_second_review: bool = False
    observer_status: ObserverStatus = "none"
    created_at: datetime


class SignupRequest(BaseModel):
    """Matches #/components/schemas/SignupRequest in openapi.yaml."""

    email: EmailStr
    password: str = Field(min_length=8)
    full_name: FullName | None = None
    role: Role = "voter"
    polling_unit_code: str | None = None


class ObserverRequestOut(BaseModel):
    """One person who asked to be an observer. Team admins only."""

    user_id: str
    email: str
    full_name: str | None = None
    polling_unit_code: str | None = None
    observer_status: ObserverStatus
    created_at: datetime


class ObserverRequestListResponse(BaseModel):
    items: list[ObserverRequestOut]
    total: int


class ObserverAccessRequest(BaseModel):
    decision: Literal["approve", "decline"]


class UpdateMeRequest(BaseModel):
    """Matches #/components/schemas/UpdateMeRequest in openapi.yaml."""

    full_name: FullName | None = None
    polling_unit_code: PollingUnitCode | None = None

    @model_validator(mode="after")
    def _require_at_least_one_field(self) -> "UpdateMeRequest":
        if self.full_name is None and "polling_unit_code" not in self.model_fields_set:
            raise ValueError("Provide full_name or polling_unit_code.")
        return self


class LoginRequest(BaseModel):
    """Matches #/components/schemas/LoginRequest in openapi.yaml."""

    email: EmailStr
    password: str


class AuthResponse(BaseModel):
    """Matches #/components/schemas/AuthResponse in openapi.yaml."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"
    user: UserOut


class EmailCodeSendRequest(BaseModel):
    """Matches #/components/schemas/EmailCodeSendRequest in openapi.yaml."""

    email: EmailStr


class EmailCodeSendResponse(BaseModel):
    """Matches #/components/schemas/EmailCodeSendResponse in openapi.yaml."""

    ok: bool = True
    email: EmailStr
    message: str


class EmailCodeVerifyRequest(BaseModel):
    """Matches #/components/schemas/EmailCodeVerifyRequest in openapi.yaml."""

    email: EmailStr
    code: EmailOtpCode

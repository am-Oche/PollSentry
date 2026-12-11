from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


class PollingUnitOut(BaseModel):
    """Matches #/components/schemas/PollingUnit in openapi.yaml."""

    id: UUID
    name: str
    code: str
    lga: str
    state: str
    latitude: float
    longitude: float
    distance_km: float | None = None
    observer_present: bool = False
    observer_checked_in_at: datetime | None = None


class PollingUnitListResponse(BaseModel):
    """Matches #/components/schemas/PollingUnitListResponse in openapi.yaml."""

    items: list[PollingUnitOut]
    total: int


class ObserverCheckInRequest(BaseModel):
    """Matches #/components/schemas/ObserverCheckInRequest in openapi.yaml."""

    polling_unit_code: str
    latitude: float | None = None
    longitude: float | None = None


class ObserverCheckInRecordOut(BaseModel):
    """Observer check-in record without observer PII."""

    id: UUID
    polling_unit_code: str
    polling_unit_name: str
    latitude: float | None = None
    longitude: float | None = None
    checked_in_at: datetime
    checked_out_at: datetime | None = None
    is_active: bool
    audit_hash: str | None = None


class ObserverCheckInStatusResponse(BaseModel):
    """Matches #/components/schemas/ObserverCheckInStatusResponse in openapi.yaml."""

    active: ObserverCheckInRecordOut | None = None
    history: list[ObserverCheckInRecordOut]


class AdminObserverCheckInRecordOut(ObserverCheckInRecordOut):
    """Admin-only check-in record including observer identity."""

    observer_id: UUID
    observer_email: str


class AdminObserverCheckInListResponse(BaseModel):
    """Matches #/components/schemas/AdminObserverCheckInListResponse in openapi.yaml."""

    items: list[AdminObserverCheckInRecordOut]
    total: int

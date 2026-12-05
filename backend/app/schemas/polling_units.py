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


class PollingUnitListResponse(BaseModel):
    """Matches #/components/schemas/PollingUnitListResponse in openapi.yaml."""

    items: list[PollingUnitOut]
    total: int

import math
from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import or_
from sqlmodel import col, select

from app.api.deps import SessionDep
from app.core.errors import ApiError
from app.models.tables import PollingUnit
from app.schemas.polling_units import PollingUnitListResponse, PollingUnitOut

router = APIRouter(prefix="/polling-units", tags=["Polling Units"])


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(d_lon / 2) ** 2
    )
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


@router.get("", response_model=PollingUnitListResponse)
async def list_polling_units(
    session: SessionDep,
    q: str | None = None,
    lat: float | None = None,
    lng: float | None = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
) -> PollingUnitListResponse:
    """Search seeded polling units with optional GPS nearest-first sorting."""
    if (lat is None) != (lng is None):
        raise ApiError(
            422,
            "VALIDATION_ERROR",
            "Both lat and lng must be provided together.",
        )

    stmt = select(PollingUnit)
    query = (q or "").strip()
    if query:
        pattern = f"%{query}%"
        stmt = stmt.where(
            or_(
                col(PollingUnit.name).ilike(pattern),
                col(PollingUnit.code).ilike(pattern),
                col(PollingUnit.lga).ilike(pattern),
            )
        )

    rows = session.exec(stmt).all()
    items: list[PollingUnitOut] = []
    for row in rows:
        dist = (
            _haversine_km(lat, lng, row.latitude, row.longitude)
            if lat is not None and lng is not None
            else None
        )
        items.append(
            PollingUnitOut(
                id=row.id,
                name=row.name,
                code=row.code,
                lga=row.lga,
                state=row.state,
                latitude=row.latitude,
                longitude=row.longitude,
                distance_km=dist,
            )
        )

    if lat is not None and lng is not None:
        items.sort(key=lambda pu: pu.distance_km if pu.distance_km is not None else 0.0)

    total = len(items)
    return PollingUnitListResponse(items=items[:limit], total=total)

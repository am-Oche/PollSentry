import math
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import or_
from sqlmodel import col, select

from app.api.deps import SessionDep
from app.core.errors import ApiError
from app.models.tables import ObserverCheckIn, PollingUnit
from app.schemas.polling_units import (
    AllGoodSummary,
    PollingUnitListResponse,
    PollingUnitOut,
)
from app.services.all_good import summarize_all_good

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


def query_polling_units_with_presence(
    session: SessionDep,
    *,
    q: str | None = None,
    lat: float | None = None,
    lng: float | None = None,
    limit: int = 20,
    is_demo: bool = False,
) -> PollingUnitListResponse:
    """Search seeded polling units with observer presence (no observer PII exposed)."""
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

    checkin_stmt = (
        select(ObserverCheckIn)
        .where(
            col(ObserverCheckIn.checked_out_at).is_(None),
            col(ObserverCheckIn.is_demo).is_(is_demo),
        )
        .order_by(col(ObserverCheckIn.checked_in_at).desc())
    )
    if is_demo:
        checkin_stmt = checkin_stmt.where(col(ObserverCheckIn.demo_cleared_at).is_(None))
    active_checkins = session.exec(checkin_stmt).all()

    presence_by_code: dict[str, datetime] = {}
    for ci in active_checkins:
        if ci.polling_unit_code not in presence_by_code:
            presence_by_code[ci.polling_unit_code] = ci.checked_in_at

    all_good_by_code = summarize_all_good(session, is_demo=is_demo)

    items: list[PollingUnitOut] = []
    for row in rows:
        dist = (
            _haversine_km(lat, lng, row.latitude, row.longitude)
            if lat is not None and lng is not None
            else None
        )
        checked_in_at = presence_by_code.get(row.code)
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
                observer_present=checked_in_at is not None,
                observer_checked_in_at=checked_in_at,
                all_good=all_good_by_code.get(row.code, AllGoodSummary()),
            )
        )

    if lat is not None and lng is not None:
        items.sort(key=lambda pu: pu.distance_km if pu.distance_km is not None else 0.0)

    total = len(items)
    return PollingUnitListResponse(items=items[:limit], total=total)


@router.get("", response_model=PollingUnitListResponse)
async def list_polling_units(
    session: SessionDep,
    q: str | None = None,
    lat: float | None = None,
    lng: float | None = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
) -> PollingUnitListResponse:
    """Search seeded polling units with optional GPS nearest-first sorting."""
    return query_polling_units_with_presence(
        session, q=q, lat=lat, lng=lng, limit=limit, is_demo=False
    )

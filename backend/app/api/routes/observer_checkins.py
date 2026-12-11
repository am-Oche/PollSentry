from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter
from sqlmodel import col, select

from app.api.deps import ObserverUser, SessionDep
from app.core.errors import ApiError
from app.models.tables import ObserverCheckIn, PollingUnit
from app.schemas.auth import UserOut
from app.schemas.polling_units import (
    ObserverCheckInRecordOut,
    ObserverCheckInRequest,
    ObserverCheckInStatusResponse,
)
from app.services.audit import append_audit_entry
from app.services.users import ensure_user_row

router = APIRouter(prefix="/observer-checkins", tags=["Observer Check-In"])


def to_checkin_record_out(
    ci: ObserverCheckIn,
    *,
    audit_hash: str | None = None,
) -> ObserverCheckInRecordOut:
    return ObserverCheckInRecordOut(
        id=ci.id,
        polling_unit_code=ci.polling_unit_code,
        polling_unit_name=ci.polling_unit_name,
        latitude=ci.latitude,
        longitude=ci.longitude,
        checked_in_at=ci.checked_in_at,
        checked_out_at=ci.checked_out_at,
        is_active=ci.checked_out_at is None,
        audit_hash=audit_hash,
    )


def _active_checkin_for_observer(
    session: SessionDep,
    *,
    observer_uuid: UUID,
    is_demo: bool,
) -> ObserverCheckIn | None:
    stmt = (
        select(ObserverCheckIn)
        .where(
            ObserverCheckIn.observer_id == observer_uuid,
            col(ObserverCheckIn.checked_out_at).is_(None),
            col(ObserverCheckIn.is_demo).is_(is_demo),
        )
        .order_by(col(ObserverCheckIn.checked_in_at).desc())
    )
    if is_demo:
        stmt = stmt.where(col(ObserverCheckIn.demo_cleared_at).is_(None))
    return session.exec(stmt).first()


def check_in_observer_record(
    session: SessionDep,
    *,
    current_user: UserOut,
    payload: ObserverCheckInRequest,
    is_demo: bool = False,
) -> ObserverCheckInRecordOut:
    """Check in an accredited observer at a polling unit (auto-checks out of old unit)."""
    if (payload.latitude is None) != (payload.longitude is None):
        raise ApiError(
            422,
            "VALIDATION_ERROR",
            "Both latitude and longitude must be provided together when sharing GPS.",
        )

    code = payload.polling_unit_code.strip()
    if not code:
        raise ApiError(422, "VALIDATION_ERROR", "polling_unit_code is required.")

    pu = session.exec(select(PollingUnit).where(PollingUnit.code == code)).first()
    if not pu:
        raise ApiError(404, "POLLING_UNIT_NOT_FOUND", "Polling unit not found.")

    observer_uuid = ensure_user_row(session, current_user)
    now = datetime.now(timezone.utc)

    active = _active_checkin_for_observer(
        session, observer_uuid=observer_uuid, is_demo=is_demo
    )
    if active is not None:
        if active.polling_unit_code == pu.code:
            raise ApiError(
                409,
                "ALREADY_CHECKED_IN",
                f"You are already checked in at {pu.name}.",
            )
        # Auto check-out from previous polling unit (history is preserved)
        active.checked_out_at = now
        session.add(active)
        append_audit_entry(
            session,
            report_id=None,
            actor_id=observer_uuid,
            action="OBSERVER_CHECKED_OUT",
            data=f"unit={active.polling_unit_code}|auto_checkout=true",
        )
        session.flush()

    checkin = ObserverCheckIn(
        observer_id=observer_uuid,
        polling_unit_code=pu.code,
        polling_unit_name=pu.name,
        latitude=payload.latitude,
        longitude=payload.longitude,
        checked_in_at=now,
        checked_out_at=None,
        is_demo=is_demo,
    )
    session.add(checkin)
    session.flush()

    gps_part = (
        f"{payload.latitude},{payload.longitude}"
        if payload.latitude is not None and payload.longitude is not None
        else "none"
    )
    audit_entry = append_audit_entry(
        session,
        report_id=None,
        actor_id=observer_uuid,
        action="OBSERVER_CHECKED_IN",
        data=f"unit={pu.code}|gps={gps_part}"[:250],
    )
    session.commit()
    session.refresh(checkin)

    return to_checkin_record_out(checkin, audit_hash=audit_entry.hash)


def check_out_observer_record(
    session: SessionDep,
    *,
    current_user: UserOut,
    is_demo: bool = False,
) -> ObserverCheckInRecordOut:
    """Check out an observer from their active polling unit without deleting history."""
    observer_uuid = ensure_user_row(session, current_user)
    active = _active_checkin_for_observer(
        session, observer_uuid=observer_uuid, is_demo=is_demo
    )
    if active is None:
        raise ApiError(
            409,
            "NOT_CHECKED_IN",
            "You are not currently checked in at any polling unit.",
        )

    active.checked_out_at = datetime.now(timezone.utc)
    session.add(active)
    audit_entry = append_audit_entry(
        session,
        report_id=None,
        actor_id=observer_uuid,
        action="OBSERVER_CHECKED_OUT",
        data=f"unit={active.polling_unit_code}|auto_checkout=false",
    )
    session.commit()
    session.refresh(active)

    return to_checkin_record_out(active, audit_hash=audit_entry.hash)


def get_observer_checkin_status(
    session: SessionDep,
    *,
    current_user: UserOut,
    is_demo: bool = False,
) -> ObserverCheckInStatusResponse:
    """Return active check-in and full check-in history for the calling observer."""
    observer_uuid = ensure_user_row(session, current_user)
    stmt = (
        select(ObserverCheckIn)
        .where(
            ObserverCheckIn.observer_id == observer_uuid,
            col(ObserverCheckIn.is_demo).is_(is_demo),
        )
        .order_by(col(ObserverCheckIn.checked_in_at).desc())
    )
    if is_demo:
        stmt = stmt.where(col(ObserverCheckIn.demo_cleared_at).is_(None))
    rows = session.exec(stmt).all()
    history = [to_checkin_record_out(r) for r in rows]
    active = next((r for r in history if r.is_active), None)
    return ObserverCheckInStatusResponse(active=active, history=history)


@router.post("/check-in", status_code=201, response_model=ObserverCheckInRecordOut)
async def observer_check_in(
    payload: ObserverCheckInRequest,
    session: SessionDep,
    current_user: ObserverUser,
) -> ObserverCheckInRecordOut:
    """Check in at a polling unit (observer only)."""
    return check_in_observer_record(
        session, current_user=current_user, payload=payload, is_demo=False
    )


@router.post("/check-out", response_model=ObserverCheckInRecordOut)
async def observer_check_out(
    session: SessionDep,
    current_user: ObserverUser,
) -> ObserverCheckInRecordOut:
    """Check out from current active polling unit (observer only)."""
    return check_out_observer_record(
        session, current_user=current_user, is_demo=False
    )


@router.get("/me", response_model=ObserverCheckInStatusResponse)
async def observer_checkin_me(
    session: SessionDep,
    current_user: ObserverUser,
) -> ObserverCheckInStatusResponse:
    """Get current observer's active check-in and check-in history."""
    return get_observer_checkin_status(
        session, current_user=current_user, is_demo=False
    )

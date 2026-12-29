"""'All good here' taps with queue length.

Count-only information for voters. This module never reads or writes reports,
confirmations, alerts, or All-Clears, so a tap can never trigger or cancel one.
"""

import math
from datetime import datetime, timedelta, timezone
from typing import cast

from sqlmodel import Session, col, select

from app.core.errors import ApiError
from app.models.tables import AllGoodTap, PollingUnit, UserAccount
from app.schemas.auth import UserOut
from app.schemas.polling_units import AllGoodRequest, AllGoodResponse, AllGoodSummary
from app.services.idempotency import (
    compute_request_hash,
    lookup_idempotent_replay,
    save_idempotent_response,
)
from app.services.users import ensure_user_row

# One tap per user per unit per hour, and counts cover the same hour, so a count
# is always a number of different people.
WINDOW = timedelta(hours=1)


def _as_utc(value: datetime) -> datetime:
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def summarize_all_good(session: Session, *, is_demo: bool) -> dict[str, AllGoodSummary]:
    """Group the last hour of taps by polling unit code."""
    taps = session.exec(
        select(AllGoodTap).where(
            col(AllGoodTap.is_demo).is_(is_demo),
            col(AllGoodTap.created_at) > datetime.now(timezone.utc) - WINDOW,
        )
    ).all()
    result: dict[str, AllGoodSummary] = {}
    for tap in taps:
        summary = result.setdefault(tap.polling_unit_code, AllGoodSummary())
        summary.total += 1
        if tap.queue == "short":
            summary.short += 1
        elif tap.queue == "medium":
            summary.medium += 1
        else:
            summary.long += 1
        created = _as_utc(tap.created_at)
        if summary.latest_at is None or created > summary.latest_at:
            summary.latest_at = created
    return result


def record_all_good(
    session: Session,
    *,
    current_user: UserOut,
    payload: AllGoodRequest,
    is_demo: bool,
    idempotency_key: str | None = None,
) -> AllGoodResponse:
    """Save one tap, limited to one per user per polling unit per hour."""
    user_id = ensure_user_row(session, current_user)
    scope = "POST:/demo/all-good" if is_demo else "POST:/all-good"
    req_hash = compute_request_hash(
        {
            "polling_unit_code": payload.polling_unit_code.strip(),
            "queue": payload.queue,
            "is_demo": is_demo,
        }
    )
    if idempotency_key:
        replay = lookup_idempotent_replay(
            session,
            scope=scope,
            actor_id=user_id,
            key=idempotency_key,
            request_hash=req_hash,
        )
        if replay is not None:
            return cast(AllGoodResponse, replay)

    unit = session.exec(
        select(PollingUnit).where(PollingUnit.code == payload.polling_unit_code.strip())
    ).first()
    if not unit:
        raise ApiError(404, "POLLING_UNIT_NOT_FOUND", "Polling unit not found.")

    # Lock this user's row so two quick taps cannot both pass the check below
    session.exec(
        select(UserAccount).where(UserAccount.id == user_id).with_for_update()
    ).first()

    now = datetime.now(timezone.utc)
    previous = session.exec(
        select(AllGoodTap)
        .where(
            AllGoodTap.user_id == user_id,
            AllGoodTap.polling_unit_code == unit.code,
            col(AllGoodTap.is_demo).is_(is_demo),
            col(AllGoodTap.created_at) > now - WINDOW,
        )
        .order_by(col(AllGoodTap.created_at).desc())
    ).first()
    if previous:
        wait = _as_utc(previous.created_at) + WINDOW - now
        minutes = max(1, math.ceil(wait.total_seconds() / 60))
        raise ApiError(
            429,
            "ALL_GOOD_LIMIT",
            f"You already tapped for this polling unit. Try again in {minutes} minutes.",
            {"retry_after_minutes": minutes},
        )

    session.add(
        AllGoodTap(
            user_id=user_id,
            polling_unit_code=unit.code,
            queue=payload.queue,
            is_demo=is_demo,
            created_at=now,
        )
    )
    session.commit()
    response_model = AllGoodResponse(
        polling_unit_code=unit.code,
        polling_unit_name=unit.name,
        queue=payload.queue,
        created_at=now,
        all_good=summarize_all_good(session, is_demo=is_demo)[unit.code],
    )
    return cast(
        AllGoodResponse,
        save_idempotent_response(
            session,
            scope=scope,
            actor_id=user_id,
            key=idempotency_key,
            request_hash=req_hash,
            status_code=201,
            response_model=response_model,
            is_demo=is_demo,
        ),
    )

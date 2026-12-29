"""Deterministic server-side ageing & recheck state rules (no AI scoring)."""

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Literal

FreshnessStatus = Literal["fresh", "needs_recheck", "stale", "resolved"]

RECHECK_AFTER_MINUTES = 60
STALE_AFTER_MINUTES = 180


def _as_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def latest_activity_timestamp(*timestamps: datetime | None) -> datetime:
    """Return the most recent non-null UTC timestamp (defaults to now if none)."""
    present = [_as_utc(ts) for ts in timestamps if ts is not None]
    if not present:
        return datetime.now(timezone.utc)
    return max(present)


@dataclass(frozen=True)
class FreshnessInfo:
    """Computed ageing and recheck readiness for a report, incident, or alert."""

    freshness_status: FreshnessStatus
    age_minutes: int
    is_stale: bool
    needs_recheck: bool
    recheck_due_at: datetime | None
    stale_at: datetime | None


def compute_freshness(
    *,
    status: str,
    has_all_clear: bool,
    last_activity_at: datetime,
    recheck_status: str = "none",
    now: datetime | None = None,
) -> FreshnessInfo:
    """Classify report/incident freshness solely from elapsed time and observer rechecks."""
    current = _as_utc(now) if now is not None else datetime.now(timezone.utc)
    activity_utc = _as_utc(last_activity_at)
    elapsed_seconds = max(0.0, (current - activity_utc).total_seconds())
    age_minutes = int(elapsed_seconds // 60)

    if has_all_clear or status in ("rejected", "withdrawn") or recheck_status == "resolved":
        return FreshnessInfo(
            freshness_status="resolved",
            age_minutes=age_minutes,
            is_stale=False,
            needs_recheck=False,
            recheck_due_at=None,
            stale_at=None,
        )

    recheck_due_at = activity_utc + timedelta(minutes=RECHECK_AFTER_MINUTES)
    stale_at = activity_utc + timedelta(minutes=STALE_AFTER_MINUTES)

    if age_minutes >= STALE_AFTER_MINUTES:
        return FreshnessInfo(
            freshness_status="stale",
            age_minutes=age_minutes,
            is_stale=True,
            needs_recheck=True,
            recheck_due_at=recheck_due_at,
            stale_at=stale_at,
        )

    if age_minutes >= RECHECK_AFTER_MINUTES or recheck_status == "could_not_verify":
        return FreshnessInfo(
            freshness_status="needs_recheck",
            age_minutes=age_minutes,
            is_stale=False,
            needs_recheck=True,
            recheck_due_at=recheck_due_at,
            stale_at=stale_at,
        )

    return FreshnessInfo(
        freshness_status="fresh",
        age_minutes=age_minutes,
        is_stale=False,
        needs_recheck=False,
        recheck_due_at=recheck_due_at,
        stale_at=stale_at,
    )

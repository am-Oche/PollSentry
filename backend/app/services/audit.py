import hashlib
from dataclasses import dataclass
from datetime import datetime, timezone
from uuid import UUID

from sqlmodel import Session, col, select

from app.models.tables import AuditLog


def _utc_iso(dt: datetime) -> str:
    normalized = (
        dt.replace(tzinfo=timezone.utc)
        if dt.tzinfo is None
        else dt.astimezone(timezone.utc)
    )
    return normalized.isoformat()


def compute_audit_hash(
    *,
    action: str,
    actor_id: UUID,
    report_id: UUID | None,
    created_at: datetime,
    event_data: str,
    previous_hash: str,
) -> str:
    report_part = str(report_id) if report_id is not None else "SYSTEM"
    payload = (
        f"{action}|{actor_id}|{report_part}|{_utc_iso(created_at)}|{event_data}|{previous_hash}"
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def append_audit_entry(
    session: Session,
    *,
    report_id: UUID | None,
    actor_id: UUID,
    action: str,
    data: str,
) -> AuditLog:
    """Append a hash-chained audit_log entry (never mutated)."""
    latest = session.exec(
        select(AuditLog).order_by(col(AuditLog.created_at).desc())
    ).first()
    previous_hash = latest.hash if latest else "GENESIS"
    created_at = datetime.now(timezone.utc)
    entry_hash = compute_audit_hash(
        action=action,
        actor_id=actor_id,
        report_id=report_id,
        created_at=created_at,
        event_data=data,
        previous_hash=previous_hash,
    )

    entry = AuditLog(
        report_id=report_id,
        actor_id=actor_id,
        action=action,
        event_data=data,
        previous_hash=previous_hash,
        hash=entry_hash,
        created_at=created_at,
    )
    session.add(entry)
    return entry


@dataclass
class AuditVerifyResult:
    status: str  # "VALID" | "COMPROMISED"
    checked_count: int
    head_hash: str | None = None
    broken_entry_id: str | None = None
    reason: str | None = None


def verify_audit_chain(session: Session) -> AuditVerifyResult:
    """Walk the audit_log chain from GENESIS and verify every hash."""
    entries = session.exec(
        select(AuditLog).order_by(col(AuditLog.created_at).asc())
    ).all()

    expected_prev = "GENESIS"
    for entry in entries:
        if entry.previous_hash != expected_prev:
            return AuditVerifyResult(
                status="COMPROMISED",
                checked_count=len(entries),
                head_hash=expected_prev if expected_prev != "GENESIS" else None,
                broken_entry_id=str(entry.id),
                reason=(
                    f"previous_hash mismatch on {entry.id}: "
                    f"expected {expected_prev}, got {entry.previous_hash}"
                ),
            )

        recomputed = compute_audit_hash(
            action=entry.action,
            actor_id=entry.actor_id,
            report_id=entry.report_id,
            created_at=entry.created_at,
            event_data=entry.event_data,
            previous_hash=entry.previous_hash,
        )
        if entry.hash != recomputed:
            return AuditVerifyResult(
                status="COMPROMISED",
                checked_count=len(entries),
                head_hash=expected_prev if expected_prev != "GENESIS" else None,
                broken_entry_id=str(entry.id),
                reason=f"hash mismatch on {entry.id}: record was modified",
            )
        expected_prev = entry.hash

    return AuditVerifyResult(
        status="VALID",
        checked_count=len(entries),
        head_hash=expected_prev if expected_prev != "GENESIS" else None,
    )


if __name__ == "__main__":
    from app.core.db import get_engine

    with Session(get_engine()) as db_session:
        res = verify_audit_chain(db_session)
        print(f"{res.status} (entries={res.checked_count})")
        if res.status != "VALID":
            print(f"Broken entry: {res.broken_entry_id} — {res.reason}")
            raise SystemExit(1)

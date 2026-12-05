import hashlib
from datetime import datetime, timezone
from uuid import UUID

from sqlmodel import Session, select

from app.models.tables import AuditLog


def append_audit_entry(
    session: Session,
    *,
    report_id: UUID,
    actor_id: UUID,
    action: str,
    data: str,
) -> AuditLog:
    """Append a hash-chained audit_log entry (never mutated)."""
    latest = session.exec(
        select(AuditLog).order_by(AuditLog.created_at.desc())  # type: ignore[attr-defined]
    ).first()
    previous_hash = latest.hash if latest else "GENESIS"
    created_at = datetime.now(timezone.utc)
    payload = (
        f"{action}|{actor_id}|{report_id}|{created_at.isoformat()}|{data}|{previous_hash}"
    )
    entry_hash = hashlib.sha256(payload.encode("utf-8")).hexdigest()

    entry = AuditLog(
        report_id=report_id,
        actor_id=actor_id,
        action=action,
        previous_hash=previous_hash,
        hash=entry_hash,
        created_at=created_at,
    )
    session.add(entry)
    return entry

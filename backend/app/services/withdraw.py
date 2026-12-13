"""Private withdraw code: the reporter can take back a report nobody has confirmed yet."""

import hashlib
import secrets

from sqlmodel import Session, col, select

from app.core.errors import ApiError
from app.models.tables import Confirmation, Report
from app.schemas.reports import WithdrawReportResponse
from app.services.audit import append_audit_entry

# No 0/O, 1/I/L: people may copy the code by hand.
_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
_CODE_LENGTH = 16


def _hash_code(code: str) -> str:
    cleaned = "".join(ch for ch in code.upper() if ch.isalnum())
    return hashlib.sha256(cleaned.encode("utf-8")).hexdigest()


def new_withdraw_code() -> tuple[str, str]:
    """Return (code shown once to the reporter, hash to store)."""
    raw = "".join(secrets.choice(_ALPHABET) for _ in range(_CODE_LENGTH))
    code = "-".join(raw[i : i + 4] for i in range(0, _CODE_LENGTH, 4))
    return code, _hash_code(code)


def withdraw_by_code(
    session: Session, code: str, *, is_demo: bool
) -> WithdrawReportResponse:
    """Hide a report from everyone, unless an observer has already confirmed it."""
    report = session.exec(
        select(Report)
        .where(
            Report.withdraw_code_hash == _hash_code(code),
            col(Report.is_demo).is_(is_demo),
            col(Report.demo_cleared_at).is_(None),
        )
        # Same lock as confirm, so a report is never confirmed and withdrawn at once
        .with_for_update()
    ).first()
    if report is None:
        raise ApiError(
            422, "WITHDRAW_CODE_INVALID", "This withdraw code is not correct."
        )
    if report.status == "withdrawn":
        raise ApiError(
            409, "ALREADY_WITHDRAWN", "This report has already been withdrawn."
        )
    if report.status == "alerted":
        raise ApiError(
            409,
            "WITHDRAW_AFTER_ALERT",
            "An alert has already been sent, so this report cannot be withdrawn. "
            "When the problem ends, a different observer must send an All-Clear.",
        )
    confirmed = session.exec(
        select(Confirmation.id).where(Confirmation.report_id == report.id)
    ).first()
    if report.status == "confirmed" or confirmed is not None:
        raise ApiError(
            409,
            "WITHDRAW_AFTER_CONFIRM",
            "An observer has already confirmed this report, so it cannot be withdrawn.",
        )

    report.status = "withdrawn"
    session.add(report)
    session.flush()
    audit = append_audit_entry(
        session,
        report_id=report.id,
        actor_id=report.reporter_id,
        action="REPORT_WITHDRAWN",
        data=f"withdraw-code|{secrets.token_hex(16)}",
    )
    session.commit()
    return WithdrawReportResponse(report_id=report.id, audit_hash=audit.hash)

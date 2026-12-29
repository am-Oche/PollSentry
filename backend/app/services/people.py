"""Who may act as an observer, and whether two accounts look like one person."""

import hashlib
from typing import Annotated, Any
from uuid import UUID

from fastapi import Header
from sqlmodel import Session
from supabase._async.client import AsyncClient

from app.core.errors import ApiError
from app.models.tables import Report, UserAccount
from app.schemas.auth import UserOut

MAX_DEVICES = 10
GMAIL_DOMAINS = ("gmail.com", "googlemail.com")

DeviceId = Annotated[str | None, Header(alias="X-Device-Id", max_length=100)]


def mailbox_key(email: str) -> str:
    """One key per real mailbox: ada+2@x.ng is ada@x.ng, and Gmail ignores dots."""
    name, _, domain = email.strip().lower().partition("@")
    name = name.split("+", 1)[0]
    if domain in GMAIL_DOMAINS:
        return f"{name.replace('.', '')}@gmail.com"
    return f"{name}@{domain}"


def device_hash(device_id: str | None) -> str | None:
    """Keep only a hash of the random id the app made. It is not a phone number or IMEI."""
    device_id = (device_id or "").strip()
    if len(device_id) < 16:
        return None
    return hashlib.sha256(device_id.encode()).hexdigest()


def known_devices(sb_user: Any) -> list[str]:
    devices = (getattr(sb_user, "app_metadata", None) or {}).get("devices")
    return [str(d) for d in devices] if isinstance(devices, list) else []


async def remember_device(
    supabase_client: AsyncClient, sb_user: Any, device_id: str | None
) -> None:
    """Remember which phones an account signs in from."""
    hashed = device_hash(device_id)
    devices = known_devices(sb_user)
    if hashed is None or hashed in devices:
        return
    await supabase_client.auth.admin.update_user_by_id(
        str(sb_user.id),
        {"app_metadata": {"devices": [*devices, hashed][-MAX_DEVICES:]}},
    )


async def _load_user(supabase_client: AsyncClient, user_id: UUID | str) -> Any | None:
    try:
        rsp = await supabase_client.auth.admin.get_user_by_id(str(user_id))
    except Exception as exc:
        if getattr(exc, "status", None) == 404 or "not found" in str(exc).lower():
            return None
        raise ApiError(
            503,
            "PERSON_CHECK_FAILED",
            "Could not check who sent this report. Nothing was saved. Try again.",
        ) from exc
    return getattr(rsp, "user", None)


async def is_same_person_for_report(
    session: Session,
    supabase_client: AsyncClient,
    *,
    report: Report,
    observer: UserOut,
    device_id: str | None,
) -> bool:
    """Return True when observer shares account, mailbox, or device with report's creator."""
    if str(report.reporter_id) == str(observer.id):
        return True
    if report.is_demo:
        return False

    reporter_row = session.get(UserAccount, report.reporter_id)
    if reporter_row is not None and mailbox_key(reporter_row.email) == mailbox_key(
        str(observer.email)
    ):
        return True

    reporter_devices = set(
        known_devices(await _load_user(supabase_client, report.reporter_id))
    )
    if reporter_devices:
        mine = set(known_devices(await _load_user(supabase_client, observer.id)))
        if hashed := device_hash(device_id):
            mine.add(hashed)
        if reporter_devices & mine:
            return True
    return False


async def ensure_different_person(
    session: Session,
    supabase_client: AsyncClient,
    *,
    report_id: UUID,
    observer: UserOut,
    device_id: str | None,
) -> None:
    """Stop one person from using two accounts to act on their own report.

    The same account is refused later by the report rules. This catches the second
    account: same mailbox, or a phone the reporter has signed in from.
    """
    report = session.get(Report, report_id)
    if report is None or report.is_demo or str(report.reporter_id) == observer.id:
        return

    if await is_same_person_for_report(
        session,
        supabase_client,
        report=report,
        observer=observer,
        device_id=device_id,
    ):
        raise ApiError(
            403,
            "SAME_PERSON_FORBIDDEN",
            "This report came from your phone or email. A different observer must check it.",
        )

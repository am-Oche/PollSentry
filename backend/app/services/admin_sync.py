"""Keep the first team admin's password the same as FIRST_SUPERUSER_PASSWORD.

Passwords live in Supabase Auth, so changing the variable on the host does nothing
until this runs at startup. It never logs the password, the email or a raw error.
"""

import asyncio
import logging
import os
from collections.abc import Awaitable, Callable
from typing import Any, Literal

from supabase._async.client import AsyncClient

from app.core.config import settings

logger = logging.getLogger("uvicorn")

MIN_PASSWORD_LENGTH = 12
MAX_PASSWORD_BYTES = 72  # Supabase uses bcrypt, which stops there
TIMEOUT_SECONDS = 20
USERS_PER_PAGE = 200
# These are written in this public repo, so they can never protect a live account
PUBLIC_PASSWORDS = {
    "changethis",
    "local-dev-password",
    "replace-with-admin-password",
}

ClientFactory = Callable[[], Awaitable[AsyncClient]]
SyncResult = Literal[
    "skipped_local",
    "password_refused",
    "already_correct",
    "created",
    "updated",
    "not_admin",
    "failed",
]


def is_deployed() -> bool:
    """Only a live server may sync, so a laptop can never overwrite the live password."""
    return settings.ENVIRONMENT != "local" or bool(
        os.environ.get("RAILWAY_ENVIRONMENT_NAME")
    )


def password_problem(password: str) -> str | None:
    if not password or password.lower() in PUBLIC_PASSWORDS:
        return "it is empty or still the public example value"
    if len(password) < MIN_PASSWORD_LENGTH:
        return f"it is shorter than {MIN_PASSWORD_LENGTH} characters"
    if len(password.encode()) > MAX_PASSWORD_BYTES:
        return f"it is longer than {MAX_PASSWORD_BYTES} bytes"
    return None


def _is_admin(sb_user: Any) -> bool:
    return (getattr(sb_user, "app_metadata", None) or {}).get("role") == "admin"


async def _sign_in(
    get_client: ClientFactory, email: str, password: str
) -> Any | None:
    """The account if this password works, None if it is wrong. Other errors are raised."""
    client = await get_client()
    try:
        rsp = await client.auth.sign_in_with_password(
            {"email": email, "password": password}
        )
    except Exception as exc:
        if (
            getattr(exc, "code", None) in ("invalid_credentials", "email_not_confirmed")
            or "invalid login credentials" in str(exc).lower()
        ):
            return None
        raise
    try:
        await client.auth.sign_out({"scope": "local"})
    except Exception:
        logger.warning("Admin sync: could not close the password check session")
    return rsp.user


async def _find_user(client: AsyncClient, email: str) -> Any | None:
    page = 1
    while True:
        users = await client.auth.admin.list_users(page=page, per_page=USERS_PER_PAGE)
        for user in users:
            if (getattr(user, "email", None) or "").lower() == email:
                return user
        if len(users) < USERS_PER_PAGE:
            return None
        page += 1


async def _sync(get_client: ClientFactory, email: str, password: str) -> SyncResult:
    signed_in = await _sign_in(get_client, email, password)
    if signed_in is not None:
        return "already_correct" if _is_admin(signed_in) else "not_admin"

    client = await get_client()
    user = await _find_user(client, email)
    if user is None:
        await client.auth.admin.create_user(
            {
                "email": email,
                "password": password,
                "email_confirm": True,
                "app_metadata": {"role": "admin"},
            }
        )
        result: SyncResult = "created"
    elif not _is_admin(user):
        # Anyone could have signed up with this email. Never turn that into an admin.
        return "not_admin"
    else:
        await client.auth.admin.update_user_by_id(
            str(user.id), {"password": password, "email_confirm": True}
        )
        result = "updated"

    return result if await _sign_in(get_client, email, password) else "failed"


async def sync_first_admin(get_client: ClientFactory) -> SyncResult:
    """Create the first admin or update its password. Never stops the app from starting."""
    if not is_deployed():
        return "skipped_local"

    # A pasted value often brings a space or new line with it
    email = settings.FIRST_SUPERUSER.strip().lower()
    password = settings.FIRST_SUPERUSER_PASSWORD.strip()
    if problem := password_problem(password):
        logger.error(
            "Admin sync: FIRST_SUPERUSER_PASSWORD was not used because %s", problem
        )
        return "password_refused"

    try:
        result = await asyncio.wait_for(
            _sync(get_client, email, password), TIMEOUT_SECONDS
        )
    except Exception as exc:
        # Only the kind of error: its text could hold private details
        logger.error(
            "Admin sync failed: %s %s", type(exc).__name__, getattr(exc, "code", "")
        )
        return "failed"

    if result == "not_admin":
        logger.error(
            "Admin sync: the FIRST_SUPERUSER account exists but is not an admin, so "
            "nothing was changed. Set its role in Supabase or use another email."
        )
    elif result == "failed":
        logger.error("Admin sync: the password was saved but sign in still fails")
    else:
        logger.info("Admin sync: %s", result)
    return result

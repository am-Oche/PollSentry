"""The live admin password follows FIRST_SUPERUSER_PASSWORD, and nothing else is touched."""

import asyncio
import logging
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.core.auth import get_supabase_client
from app.core.config import settings
from app.main import app
from app.services.admin_sync import sync_first_admin
from tests.test_auth import FakeSupabaseClient

EMAIL = "admin@pollsentry.ng"
OLD = "old-seeded-password"
NEW = "brand-new-password-2026"


@pytest.fixture(autouse=True)
def live_server(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(settings, "FIRST_SUPERUSER", EMAIL)
    monkeypatch.setattr(settings, "FIRST_SUPERUSER_PASSWORD", NEW)
    monkeypatch.delenv("RAILWAY_ENVIRONMENT_NAME", raising=False)


@pytest.fixture()
def fake() -> FakeSupabaseClient:
    return FakeSupabaseClient()


def _add(fake: FakeSupabaseClient, role: str, email: str = EMAIL) -> Any:
    return asyncio.run(
        fake.auth.admin.create_user(
            {"email": email, "password": OLD, "app_metadata": {"role": role}}
        )
    ).user


def _sync(fake: FakeSupabaseClient) -> str:
    async def get_client() -> Any:
        return fake

    return asyncio.run(sync_first_admin(get_client))


def _password(fake: FakeSupabaseClient, email: str = EMAIL) -> str:
    return str(fake.auth.users_by_email[email]["password"])


def test_old_admin_password_is_replaced(fake: FakeSupabaseClient) -> None:
    before = _add(fake, "admin")
    _add(fake, "voter", "voter@pollsentry.ng")
    assert _sync(fake) == "updated"
    assert _password(fake) == NEW
    after = fake.auth.users_by_email[EMAIL]["user"]
    assert after.id == before.id
    assert after.app_metadata["role"] == "admin"
    assert _password(fake, "voter@pollsentry.ng") == OLD
    assert _sync(fake) == "already_correct"


def test_missing_admin_is_created(fake: FakeSupabaseClient) -> None:
    assert _sync(fake) == "created"
    assert fake.auth.users_by_email[EMAIL]["user"].app_metadata == {"role": "admin"}


@pytest.mark.parametrize("role", ["voter", "observer"])
def test_other_account_never_becomes_admin(
    fake: FakeSupabaseClient, role: str
) -> None:
    _add(fake, role)
    assert _sync(fake) == "not_admin"
    assert _password(fake) == OLD
    assert fake.auth.users_by_email[EMAIL]["user"].app_metadata["role"] == role


@pytest.mark.parametrize(
    "bad", ["", "short", "local-dev-password", "replace-with-admin-password", "x" * 73]
)
def test_weak_or_public_password_is_refused(
    fake: FakeSupabaseClient, monkeypatch: pytest.MonkeyPatch, bad: str
) -> None:
    _add(fake, "admin")
    monkeypatch.setattr(settings, "FIRST_SUPERUSER_PASSWORD", bad)
    assert _sync(fake) == "password_refused"
    assert _password(fake) == OLD


def test_pasted_spaces_are_ignored(
    fake: FakeSupabaseClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    _add(fake, "admin")
    monkeypatch.setattr(settings, "FIRST_SUPERUSER_PASSWORD", f" {NEW}\n")
    assert _sync(fake) == "updated"
    assert _password(fake) == NEW


def test_runs_only_on_a_live_server(
    fake: FakeSupabaseClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    _add(fake, "admin")
    monkeypatch.setattr(settings, "ENVIRONMENT", "local")
    assert _sync(fake) == "skipped_local"
    assert _password(fake) == OLD
    monkeypatch.setenv("RAILWAY_ENVIRONMENT_NAME", "production")
    assert _sync(fake) == "updated"


def test_supabase_error_changes_nothing_and_leaks_nothing(
    fake: FakeSupabaseClient,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    _add(fake, "admin")

    async def broken(creds: dict[str, str]) -> None:
        raise RuntimeError(f"network down {creds}")

    monkeypatch.setattr(fake.auth, "sign_in_with_password", broken)
    logger = logging.getLogger("uvicorn")
    logger.addHandler(caplog.handler)
    try:
        assert _sync(fake) == "failed"
    finally:
        logger.removeHandler(caplog.handler)
    assert "Admin sync failed: RuntimeError" in caplog.text
    assert NEW not in caplog.text and EMAIL not in caplog.text
    assert _password(fake) == OLD


def test_admin_can_log_in_after_startup(
    fake: FakeSupabaseClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    _add(fake, "admin")

    async def get_client() -> Any:
        return fake

    monkeypatch.setattr("app.main.get_supabase_client", get_client)
    monkeypatch.setitem(app.dependency_overrides, get_supabase_client, get_client)
    with TestClient(app) as client:
        assert client.get("/health").json() == {"ok": True}
        new = client.post("/auth/login", json={"email": EMAIL, "password": NEW})
        old = client.post("/auth/login", json={"email": EMAIL, "password": OLD})
    assert new.status_code == 200 and new.json()["user"]["role"] == "admin"
    assert old.status_code == 401

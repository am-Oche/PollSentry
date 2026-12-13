"""Observer role is by team approval only, and one person cannot act with two accounts."""

import asyncio
from collections.abc import Generator
from types import SimpleNamespace
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, select

from app.api.deps import get_db
from app.core.auth import extract_user_out, get_supabase_client
from app.db.seed import seed_database
from app.main import app
from app.models.tables import AuditLog, UserAccount
from app.services.people import mailbox_key
from tests.test_auth import FakeSupabaseClient

PASSWORD = "Password123!"
PHONE_A = "phone-a-0123456789"
PHONE_B = "phone-b-0123456789"


@pytest.fixture()
def env() -> Generator[SimpleNamespace, None, None]:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    SQLModel.metadata.create_all(engine)
    with Session(engine) as session:
        seed_database(session)
    fake = FakeSupabaseClient(auto_approve=False)

    async def _supabase() -> FakeSupabaseClient:
        return fake

    def _db() -> Generator[Session, None, None]:
        with Session(engine) as session:
            yield session

    app.dependency_overrides[get_supabase_client] = _supabase
    app.dependency_overrides[get_db] = _db
    asyncio.run(
        fake.auth.admin.create_user(
            {
                "email": "team@pollsentry.ng",
                "password": PASSWORD,
                "app_metadata": {"role": "admin"},
            }
        )
    )
    with TestClient(app) as client:
        admin = client.post(
            "/auth/login", json={"email": "team@pollsentry.ng", "password": PASSWORD}
        ).json()["access_token"]
        yield SimpleNamespace(client=client, fake=fake, engine=engine, admin=admin)
    app.dependency_overrides.pop(get_supabase_client, None)
    app.dependency_overrides.pop(get_db, None)


def _h(token: str, phone: str | None = None) -> dict[str, str]:
    headers = {"Authorization": f"Bearer {token}"}
    if phone:
        headers["X-Device-Id"] = phone
    return headers


def _signup(env: Any, email: str, role: str = "voter", phone: str | None = None) -> Any:
    res = env.client.post(
        "/auth/signup",
        json={"email": email, "password": PASSWORD, "role": role, "full_name": "Ada Obi"},
        headers={"X-Device-Id": phone} if phone else {},
    )
    assert res.status_code == 201, res.text
    body = res.json()
    return SimpleNamespace(token=body["access_token"], **body["user"])


def _decide(env: Any, user_id: str, decision: str, token: str | None = None) -> Any:
    return env.client.patch(
        f"/admin/observers/{user_id}/access",
        json={"decision": decision},
        headers=_h(token or env.admin),
    )


def _observer(env: Any, email: str, phone: str | None = None) -> Any:
    person = _signup(env, email, "observer", phone)
    assert _decide(env, person.id, "approve").status_code == 200
    return person


def _report(env: Any, token: str) -> str:
    res = env.client.post(
        "/reports",
        headers=_h(token),
        data={
            "polling_unit_name": "Wuse II Primary School",
            "polling_unit_code": "FCT/AMAC/01/001",
            "latitude": "9.0765",
            "longitude": "7.4754",
            "what_happened": "People are sharing money for votes.",
            "category": "vote_buying",
            "severity": "high",
        },
    )
    assert res.status_code == 201, res.text
    return str(res.json()["report"]["id"])


def test_asking_to_be_observer_gives_only_a_voter_account(env: Any) -> None:
    voter = _signup(env, "voter@pollsentry.ng")
    asked = _signup(env, "asked@pollsentry.ng", "observer")
    assert (voter.role, voter.observer_status) == ("voter", "none")
    assert (asked.role, asked.observer_status) == ("voter", "pending")

    report_id = _report(env, voter.token)
    res = env.client.post(f"/reports/{report_id}/confirm", json={}, headers=_h(asked.token))
    assert res.status_code == 403
    assert res.json()["code"] == "ROLE_NOT_ALLOWED"

    # Nobody can approve themselves, and voters cannot open the list
    assert _decide(env, asked.id, "approve", asked.token).status_code == 403
    assert env.client.get("/admin/observers", headers=_h(asked.token)).status_code == 403


def test_admin_approves_then_declines(env: Any) -> None:
    voter = _signup(env, "voter@pollsentry.ng")
    asked = _signup(env, "asked@pollsentry.ng", "observer")
    _report(env, asked.token)  # already has a row in our own users table, as a voter

    listed = env.client.get("/admin/observers", headers=_h(env.admin)).json()
    assert [(i["email"], i["observer_status"]) for i in listed["items"]] == [
        ("asked@pollsentry.ng", "pending")
    ]

    assert _decide(env, asked.id, "approve").json()["observer_status"] == "approved"
    # Same token works at once: the role is read fresh on every request
    me = env.client.get("/auth/me", headers=_h(asked.token)).json()
    assert me["role"] == "observer"
    first, second = _report(env, voter.token), _report(env, voter.token)
    ok = env.client.post(f"/reports/{first}/confirm", json={}, headers=_h(asked.token))
    assert ok.status_code == 200, ok.text

    assert _decide(env, asked.id, "decline").json()["observer_status"] == "declined"
    stopped = env.client.post(f"/reports/{second}/confirm", json={}, headers=_h(asked.token))
    assert stopped.status_code == 403

    with Session(env.engine) as session:
        actions = session.exec(select(AuditLog.action)).all()
        roles = {u.email: u.role for u in session.exec(select(UserAccount)).all()}
    assert "OBSERVER_APPROVED" in actions and "OBSERVER_DECLINED" in actions
    assert roles["asked@pollsentry.ng"] == "voter"


def test_admin_cannot_promote_someone_who_never_asked(env: Any) -> None:
    voter = _signup(env, "voter@pollsentry.ng")
    res = _decide(env, voter.id, "approve")
    assert res.status_code == 422
    assert res.json()["code"] == "NO_OBSERVER_REQUEST"


def test_voter_can_ask_later_with_the_same_account(env: Any) -> None:
    voter = _signup(env, "voter@pollsentry.ng")
    asked = env.client.post("/auth/observer-request", headers=_h(voter.token))
    assert asked.status_code == 200
    assert (asked.json()["role"], asked.json()["observer_status"]) == ("voter", "pending")
    again = env.client.post("/auth/observer-request", headers=_h(voter.token))
    assert again.status_code == 409
    assert env.client.post("/auth/observer-request").status_code == 401


def test_old_self_made_observers_must_wait_for_approval() -> None:
    old = SimpleNamespace(
        id="u1",
        email="old@pollsentry.ng",
        app_metadata={"role": "observer"},
        user_metadata={"observer_status": "approved"},
        created_at=None,
    )
    user = extract_user_out(old)
    assert (user.role, user.observer_status) == ("voter", "pending")


@pytest.mark.parametrize("action", ["confirm", "reject"])
def test_same_phone_second_account_is_refused(env: Any, action: str) -> None:
    body = {"reason": "This did not happen."} if action == "reject" else {}
    voter = _signup(env, "ada@pollsentry.ng", phone=PHONE_A)
    report_id = _report(env, voter.token)

    # Second email made on the same phone
    twin = _observer(env, "another.ada@pollsentry.ng", PHONE_A)
    url = f"/reports/{report_id}/{action}"
    res = env.client.post(url, json=body, headers=_h(twin.token))
    assert res.status_code == 403
    assert res.json()["code"] == "SAME_PERSON_FORBIDDEN"

    # Observer account made elsewhere, now used on the reporter's phone
    other = _observer(env, "musa@pollsentry.ng", PHONE_B)
    res = env.client.post(url, json=body, headers=_h(other.token, PHONE_A))
    assert res.json()["code"] == "SAME_PERSON_FORBIDDEN"

    res = env.client.post(url, json=body, headers=_h(other.token, PHONE_B))
    assert res.status_code == 200, res.text


def test_phone_is_remembered_at_login(env: Any) -> None:
    voter = _signup(env, "ada@pollsentry.ng", phone=PHONE_B)
    env.client.post(
        "/auth/login",
        json={"email": "ada@pollsentry.ng", "password": PASSWORD},
        headers={"X-Device-Id": PHONE_A},
    )
    report_id = _report(env, voter.token)
    twin = _observer(env, "twin@pollsentry.ng", PHONE_A)
    res = env.client.post(f"/reports/{report_id}/confirm", json={}, headers=_h(twin.token))
    assert res.json()["code"] == "SAME_PERSON_FORBIDDEN"


def test_same_mailbox_second_account_is_refused(env: Any) -> None:
    voter = _signup(env, "ada.obi@gmail.com")
    twin = _observer(env, "adaobi+observer@gmail.com")
    report_id = _report(env, voter.token)
    res = env.client.post(f"/reports/{report_id}/confirm", json={}, headers=_h(twin.token))
    assert res.json()["code"] == "SAME_PERSON_FORBIDDEN"
    assert mailbox_key("a.b@yahoo.com") != mailbox_key("ab@yahoo.com")


def test_all_clear_by_the_reporters_second_account_is_refused(env: Any) -> None:
    voter = _signup(env, "ada@pollsentry.ng", phone=PHONE_A)
    good = _observer(env, "musa@pollsentry.ng", PHONE_B)
    twin = _observer(env, "twin@pollsentry.ng", PHONE_A)
    url = f"/reports/{_report(env, voter.token)}"
    for step in ("confirm", "notice-check", "alert"):
        res = env.client.post(f"{url}/{step}", json={}, headers=_h(good.token))
        assert res.status_code in (200, 201), res.text
    res = env.client.post(f"{url}/all-clear", headers=_h(twin.token))
    assert res.json()["code"] == "SAME_PERSON_FORBIDDEN"
    assert env.client.post(f"{url}/all-clear", headers=_h(good.token)).status_code == 201


def test_check_fails_closed_when_accounts_cannot_be_read(
    env: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    voter = _signup(env, "ada@pollsentry.ng")
    musa = _observer(env, "musa@pollsentry.ng")
    report_id = _report(env, voter.token)

    async def _down(_: str) -> None:
        raise ConnectionError("network down")

    monkeypatch.setattr(env.fake.auth.admin, "get_user_by_id", _down)
    res = env.client.post(f"/reports/{report_id}/confirm", json={}, headers=_h(musa.token))
    assert res.status_code == 503
    assert res.json()["code"] == "PERSON_CHECK_FAILED"


def test_device_hash_never_leaves_the_server(env: Any) -> None:
    voter = _signup(env, "ada@pollsentry.ng", phone=PHONE_A)
    me = env.client.get("/auth/me", headers=_h(voter.token)).json()
    assert "devices" not in me
    assert PHONE_A not in str(env.fake.auth.users_by_email["ada@pollsentry.ng"]["user"])

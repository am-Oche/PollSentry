"""Reporter "My Report" follow view: ownership, timeline, PII, demo isolation."""

from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel

from app.api.deps import get_db
from app.core.auth import get_supabase_client
from app.db.seed import seed_database
from app.main import app
from app.services.storage import StorageService, get_storage_service
from tests.test_auth import FakeSupabaseClient


@pytest.fixture()
def follow_env(tmp_path: Path) -> Generator[tuple[TestClient, object], None, None]:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    SQLModel.metadata.create_all(engine)
    with Session(engine) as s:
        seed_database(s)

    fake_sb = FakeSupabaseClient()
    storage = StorageService(local_root=tmp_path / "storage")

    def _override_db() -> Generator[Session, None, None]:
        with Session(engine) as session:
            yield session

    async def _override_sb() -> FakeSupabaseClient:
        return fake_sb

    def _override_storage() -> StorageService:
        return storage

    app.dependency_overrides[get_db] = _override_db
    app.dependency_overrides[get_supabase_client] = _override_sb
    app.dependency_overrides[get_storage_service] = _override_storage

    with TestClient(app) as client:
        yield client, engine

    app.dependency_overrides.clear()


def _signup(client: TestClient, email: str, role: str) -> str:
    res = client.post(
        "/auth/signup",
        json={"email": email, "password": "Password123!", "role": role},
    )
    assert res.status_code == 201
    return str(res.json()["access_token"])


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _create_report(client: TestClient, token: str, *, what: str) -> str:
    res = client.post(
        "/reports",
        headers=_auth(token),
        data={
            "polling_unit_name": "Wuse II Primary School",
            "polling_unit_code": "FCT/AMAC/01/001",
            "latitude": "9.0765",
            "longitude": "7.4754",
            "what_happened": what,
            "category": "late_start",
            "severity": "medium",
        },
    )
    assert res.status_code == 201
    return str(res.json()["report"]["id"])


def _states(payload: dict) -> list[str]:
    return [step["state"] for step in payload["steps"]]


def test_reporter_follows_own_report_through_full_lifecycle(
    follow_env: tuple[TestClient, object],
) -> None:
    client, _engine = follow_env

    voter_tok = _signup(client, "follow.voter@pollsentry.ng", "voter")
    other_tok = _signup(client, "follow.other@pollsentry.ng", "voter")
    reporter_obs_tok = _signup(client, "follow.obs.reporter@pollsentry.ng", "observer")
    second_obs_tok = _signup(client, "follow.obs.second@pollsentry.ng", "observer")

    # An observer files their own report so we can prove self-confirm is blocked.
    own_report_id = _create_report(
        client, reporter_obs_tok, what="Observer-reported late start at the gate."
    )
    assert (
        client.post(
            f"/reports/{own_report_id}/confirm",
            headers=_auth(reporter_obs_tok),
            json={},
        ).status_code
        == 403
    )

    report_id = _create_report(
        client,
        voter_tok,
        what="Presiding officer has not arrived with BVAS as of 9:15 AM.",
    )

    # 1. Fresh report -> waiting for a different observer
    res = client.get(f"/reports/{report_id}/status?lang=pcm", headers=_auth(voter_tok))
    assert res.status_code == 200
    payload = res.json()
    assert payload["status"] == "waiting_confirmation"
    assert _states(payload) == ["done", "current", "todo", "todo", "todo"]
    assert payload["labels_draft"] is True
    assert payload["polling_unit_code"] == "FCT/AMAC/01/001"
    assert payload["is_demo"] is False
    assert payload["share_text"].startswith("PollSentry update for")
    assert "Wuse II Primary School" in payload["share_text"]

    # Five-language labels are present on every step; Pidgin is the default voice
    for step in payload["steps"]:
        assert set(step["labels"]) == {"en", "pcm", "ha", "yo", "ig"}
        assert all(str(step["labels"][lang]).strip() for lang in ("en", "pcm"))

    # No reporter or observer identity in the payload
    blob = res.text.lower()
    for leak in ("email", "phone", "reporter_id", "confirmer", "user_id", "@"):
        assert leak not in blob, f"leaked {leak}"

    # Another voter cannot follow someone else's report; anonymous cannot either
    assert (
        client.get(f"/reports/{report_id}/status", headers=_auth(other_tok)).status_code
        == 403
    )
    anon = client.get(f"/reports/{report_id}/status")
    assert anon.status_code in (401, 403)

    # Reporter alone never moves the report: voter cannot confirm
    assert (
        client.post(
            f"/reports/{report_id}/confirm", headers=_auth(voter_tok), json={}
        ).status_code
        == 403
    )
    still = client.get(f"/reports/{report_id}/status", headers=_auth(voter_tok))
    assert still.json()["status"] == "waiting_confirmation"

    # 2. A different observer confirms
    assert (
        client.post(
            f"/reports/{report_id}/confirm", headers=_auth(second_obs_tok), json={}
        ).status_code
        == 200
    )
    payload = client.get(
        f"/reports/{report_id}/status?lang=en", headers=_auth(voter_tok)
    ).json()
    assert payload["status"] == "confirmed"
    assert _states(payload) == ["done", "done", "current", "todo", "todo"]
    assert payload["status_label"]["en"] == "Confirmed by a different observer"
    assert payload["share_text"].startswith("PollSentry update for")

    # 3. Notice check runs, then the alert goes out
    assert (
        client.post(
            f"/reports/{report_id}/notice-check",
            headers=_auth(second_obs_tok),
            json={},
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/reports/{report_id}/alert", headers=_auth(second_obs_tok), json={}
        ).status_code
        == 201
    )
    payload = client.get(f"/reports/{report_id}/status", headers=_auth(voter_tok)).json()
    assert payload["status"] == "alert_sent"
    assert _states(payload) == ["done", "done", "done", "current", "todo"]

    # 4. All-Clear closes the timeline
    assert (
        client.post(
            f"/reports/{report_id}/all-clear", headers=_auth(second_obs_tok)
        ).status_code
        == 201
    )
    payload = client.get(f"/reports/{report_id}/status", headers=_auth(voter_tok)).json()
    assert payload["status"] == "all_clear"
    assert _states(payload) == ["done", "done", "done", "done", "done"]
    assert payload["status_label"]["pcm"] == "All-Clear don comot"


def test_rejected_report_shows_rejected_status_to_reporter(
    follow_env: tuple[TestClient, object],
) -> None:
    client, _engine = follow_env

    voter_tok = _signup(client, "follow.reject.voter@pollsentry.ng", "voter")
    obs_tok = _signup(client, "follow.reject.obs@pollsentry.ng", "observer")

    report_id = _create_report(
        client, voter_tok, what="Claim that voting closes at noon (false notice)."
    )
    res = client.post(
        f"/reports/{report_id}/reject",
        headers=_auth(obs_tok),
        json={"reason": "No evidence and contradicts the official timetable."},
    )
    assert res.status_code == 200

    payload = client.get(
        f"/reports/{report_id}/status", headers=_auth(voter_tok)
    ).json()
    assert payload["status"] == "rejected"
    assert _states(payload) == ["done", "current", "todo", "todo", "todo"]
    assert payload["status_label"]["en"] == "Report rejected by observers"
    assert "@" not in payload["share_text"]


def test_demo_follow_status_isolated_and_cleared_by_reset(
    follow_env: tuple[TestClient, object],
) -> None:
    client, _engine = follow_env

    voter_tok = _signup(client, "follow.demo.voter@pollsentry.ng", "voter")

    # Real report must not be reachable through the demo endpoint
    real_id = _create_report(client, voter_tok, what="Real report for isolation test.")
    assert (
        client.get(f"/demo/reports/{real_id}/status").status_code == 404
    )

    res = client.post(
        "/demo/reports",
        data={
            "polling_unit_name": "Kubwa Phase II Primary School",
            "polling_unit_code": "FCT/BWARI/02/004",
            "latitude": "9.1100",
            "longitude": "7.4100",
            "what_happened": "Demo report used for follow-status isolation test.",
            "category": "late_start",
            "severity": "low",
        },
    )
    assert res.status_code == 201
    demo_id = str(res.json()["report"]["id"])

    payload = client.get(f"/demo/reports/{demo_id}/status?lang=pcm").json()
    assert payload["status"] == "waiting_confirmation"
    assert payload["is_demo"] is True
    assert _states(payload) == ["done", "current", "todo", "todo", "todo"]

    # Real endpoint hides demo rows even with a valid login
    assert (
        client.get(f"/reports/{demo_id}/status", headers=_auth(voter_tok)).status_code
        == 404
    )

    # Demo observer confirms -> reporter follow view moves to confirmed
    assert client.post(f"/demo/reports/{demo_id}/confirm", json={}).status_code == 200
    payload = client.get(f"/demo/reports/{demo_id}/status").json()
    assert payload["status"] == "confirmed"

    # Reset clears the created demo report
    assert client.post("/demo/reset").status_code == 200
    assert client.get(f"/demo/reports/{demo_id}/status").status_code == 404

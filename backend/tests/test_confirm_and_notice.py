from collections.abc import Generator
from pathlib import Path
from uuid import uuid4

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
def step6_env(tmp_path: Path) -> Generator[TestClient, None, None]:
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
        yield client

    app.dependency_overrides.clear()


def _signup(client: TestClient, email: str, role: str) -> tuple[str, str]:
    res = client.post(
        "/auth/signup",
        json={"email": email, "password": "Password123!", "role": role},
    )
    assert res.status_code == 201
    data = res.json()
    return data["access_token"], data["user"]["id"]


def test_confirm_requires_different_observer(step6_env: TestClient) -> None:
    voter_tok, _ = _signup(step6_env, "voter6@pollsentry.ng", "voter")
    obs1_tok, obs1_id = _signup(step6_env, "obs1@pollsentry.ng", "observer")
    obs2_tok, obs2_id = _signup(step6_env, "obs2@pollsentry.ng", "observer")
    obs3_tok, _ = _signup(step6_env, "obs3@pollsentry.ng", "observer")

    # Observer 1 creates a report
    created = step6_env.post(
        "/reports",
        headers={"Authorization": f"Bearer {obs1_tok}"},
        data={
            "polling_unit_name": "Garki Model Primary School",
            "polling_unit_code": "FCT/AMAC/02/004",
            "latitude": "9.0333",
            "longitude": "7.4889",
            "what_happened": "Ballot box seal looks tampered at gate.",
            "category": "other",
            "severity": "high",
        },
    )
    assert created.status_code == 201
    report_id = created.json()["report"]["id"]

    # 1. Voter cannot confirm (403 ROLE_NOT_ALLOWED)
    voter_res = step6_env.post(
        f"/reports/{report_id}/confirm",
        headers={"Authorization": f"Bearer {voter_tok}"},
        json={"note": "Trying as voter"},
    )
    assert voter_res.status_code == 403
    assert voter_res.json()["code"] == "ROLE_NOT_ALLOWED"

    # 2. Same user (obs1) CANNOT confirm own report (403 SELF_CONFIRMATION_FORBIDDEN)
    self_res = step6_env.post(
        f"/reports/{report_id}/confirm",
        headers={"Authorization": f"Bearer {obs1_tok}"},
        json={"note": "Confirming my own report"},
    )
    assert self_res.status_code == 403
    assert self_res.json()["code"] == "SELF_CONFIRMATION_FORBIDDEN"

    # 3. Different observer (obs2) confirms OK
    ok_res = step6_env.post(
        f"/reports/{report_id}/confirm",
        headers={"Authorization": f"Bearer {obs2_tok}"},
        json={"note": "Verified on site at Garki gate."},
    )
    assert ok_res.status_code == 200
    ok_body = ok_res.json()
    assert ok_body["status"] == "confirmed"
    assert ok_body["confirmation"]["confirmer_id"] == obs2_id
    assert ok_body["confirmation"]["confirmer_id"] != obs1_id

    # 4. Duplicate confirm by obs2 rejected (409 DUPLICATE_CONFIRMATION)
    dup_res = step6_env.post(
        f"/reports/{report_id}/confirm",
        headers={"Authorization": f"Bearer {obs2_tok}"},
    )
    assert dup_res.status_code == 409
    assert dup_res.json()["code"] == "DUPLICATE_CONFIRMATION"

    # 5. Third distinct observer (obs3) can also confirm (supports danger level count)
    ok3 = step6_env.post(
        f"/reports/{report_id}/confirm",
        headers={"Authorization": f"Bearer {obs3_tok}"},
    )
    assert ok3.status_code == 200

    detail = step6_env.get(f"/reports/{report_id}").json()
    assert detail["report"]["confirmation_count"] == 2
    assert [a["action"] for a in detail["audit_log"]] == [
        "REPORT_CREATED",
        "REPORT_CONFIRMED",
        "REPORT_CONFIRMED",
    ]
    # Audit log chain links cleanly
    assert detail["audit_log"][1]["previous_hash"] == detail["audit_log"][0]["hash"]


def test_notice_checker_matched_and_unverified(step6_env: TestClient) -> None:
    voter_tok, _ = _signup(step6_env, "voter.nc@pollsentry.ng", "voter")
    obs_tok, _ = _signup(step6_env, "obs.nc@pollsentry.ng", "observer")

    # Report with no INEC notice match -> unverified
    rep1 = step6_env.post(
        "/reports",
        headers={"Authorization": f"Bearer {voter_tok}"},
        data={
            "polling_unit_name": "Nyanya Market Square",
            "polling_unit_code": "FCT/AMAC/05/003",
            "latitude": "9.0267",
            "longitude": "7.5683",
            "what_happened": "Generator ran out of fuel near registration desk.",
            "category": "other",
            "severity": "low",
        },
    ).json()["report"]

    unverified = step6_env.post(
        f"/reports/{rep1['id']}/notice-check",
        headers={"Authorization": f"Bearer {obs_tok}"},
    )
    assert unverified.status_code == 200
    u_body = unverified.json()
    assert u_body["result"] == "unverified"
    assert u_body["notice_id"] is None
    assert u_body["notice_title"] is None
    assert u_body["source_url"] is None

    # Notice check matching official INEC notice -> matched + source_url
    matched = step6_env.post(
        f"/reports/{rep1['id']}/notice-check",
        headers={"Authorization": f"Bearer {obs_tok}"},
        json={
            "text_override": "Flyer claims voting closes at 12 noon instead of 2:30 PM."
        },
    )
    assert matched.status_code == 200
    m_body = matched.json()
    assert m_body["result"] == "matched"
    assert "Voting Hours" in m_body["notice_title"]
    assert m_body["source_url"] == "https://inecnigeria.org/notices/voting-hours-2026"

    # Missing report -> 404
    missing = step6_env.post(
        f"/reports/{uuid4()}/notice-check",
        headers={"Authorization": f"Bearer {obs_tok}"},
    )
    assert missing.status_code == 404
    assert missing.json()["code"] == "REPORT_NOT_FOUND"

from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel

from app.api.deps import get_db
from app.core.auth import get_supabase_client
from app.db.seed import SEED_NOTICES, seed_database
from app.main import app
from app.services.storage import StorageService, get_storage_service
from tests.test_auth import FakeSupabaseClient


@pytest.fixture()
def step13_client(tmp_path: Path) -> Generator[TestClient, None, None]:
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


def _signup(client: TestClient, email: str, role: str) -> str:
    res = client.post(
        "/auth/signup",
        json={"email": email, "password": "Password123!", "role": role},
    )
    assert res.status_code == 201
    return str(res.json()["access_token"])


def test_seeded_notices_labeled_and_use_real_inec_domains() -> None:
    assert len(SEED_NOTICES) == 6
    for n in SEED_NOTICES:
        assert str(n["title"]).startswith("[Demo Sample]")
        assert str(n["source_url"]).startswith(
            (
                "https://www.inecnigeria.org/",
                "https://cvr.inecnigeria.org/",
                "https://inecelectionresults.ng/",
            )
        )


def test_fake_inec_notice_requires_matched_check_before_alert(
    step13_client: TestClient,
) -> None:
    voter = _signup(step13_client, "voter13a@pollsentry.ng", "voter")
    obs = _signup(step13_client, "obs13a@pollsentry.ng", "observer")

    # Report with category=fake_inec_notice whose text does NOT match any official notice
    rep = step13_client.post(
        "/reports",
        headers={"Authorization": f"Bearer {voter}"},
        data={
            "polling_unit_name": "Wuse II Primary School",
            "polling_unit_code": "FCT/AMAC/01/001",
            "latitude": "9.0765",
            "longitude": "7.4754",
            "what_happened": "Unrelated rumour about generator fuel shortage.",
            "category": "fake_inec_notice",
            "severity": "high",
        },
    ).json()["report"]

    assert (
        step13_client.post(
            f"/reports/{rep['id']}/confirm",
            headers={"Authorization": f"Bearer {obs}"},
        ).status_code
        == 200
    )

    nc_unverified = step13_client.post(
        f"/reports/{rep['id']}/notice-check",
        headers={"Authorization": f"Bearer {obs}"},
    )
    assert nc_unverified.status_code == 200
    assert nc_unverified.json()["result"] == "unverified"

    # Alert MUST be blocked when fake_inec_notice check is unverified
    blocked = step13_client.post(
        f"/reports/{rep['id']}/alert",
        headers={"Authorization": f"Bearer {obs}"},
    )
    assert blocked.status_code == 409
    assert blocked.json()["code"] == "FAKE_NOTICE_UNVERIFIED"

    # After matching an official notice, alert succeeds
    nc_match = step13_client.post(
        f"/reports/{rep['id']}/notice-check",
        headers={"Authorization": f"Bearer {obs}"},
        json={"text_override": "Fake flyer says voting closes at 12 noon instead of 2:30 PM."},
    )
    assert nc_match.status_code == 200
    assert nc_match.json()["result"] == "matched"

    ok_alert = step13_client.post(
        f"/reports/{rep['id']}/alert",
        headers={"Authorization": f"Bearer {obs}"},
    )
    assert ok_alert.status_code == 201
    assert ok_alert.json()["status"] == "alerted"


def test_observer_reject_marks_report_rejected_with_reason(
    step13_client: TestClient,
) -> None:
    voter = _signup(step13_client, "voter13b@pollsentry.ng", "voter")
    obs1 = _signup(step13_client, "obs13b1@pollsentry.ng", "observer")
    obs2 = _signup(step13_client, "obs13b2@pollsentry.ng", "observer")

    rep_id = step13_client.post(
        "/reports",
        headers={"Authorization": f"Bearer {obs1}"},
        data={
            "polling_unit_name": "Garki Model Primary School",
            "polling_unit_code": "FCT/AMAC/02/004",
            "latitude": "9.0333",
            "longitude": "7.4889",
            "what_happened": "Suspicious unverified flyer seen outside gate.",
            "category": "fake_inec_notice",
            "severity": "medium",
        },
    ).json()["report"]["id"]

    # Voter cannot reject
    assert (
        step13_client.post(
            f"/reports/{rep_id}/reject",
            headers={"Authorization": f"Bearer {voter}"},
            json={"reason": "Not an observer"},
        ).status_code
        == 403
    )

    # Same observer cannot reject own report
    assert (
        step13_client.post(
            f"/reports/{rep_id}/reject",
            headers={"Authorization": f"Bearer {obs1}"},
            json={"reason": "Self reject"},
        ).status_code
        == 403
    )

    # Different observer rejects with reason
    rej = step13_client.post(
        f"/reports/{rep_id}/reject",
        headers={"Authorization": f"Bearer {obs2}"},
        json={"reason": "Duplicate prank photo from old 2019 election."},
    )
    assert rej.status_code == 200
    rej_body = rej.json()
    assert rej_body["status"] == "rejection_pending_review"
    assert rej_body["reason"] == "Duplicate prank photo from old 2019 election."

    # Rejected report awaits second review and cannot be confirmed or alerted
    detail = step13_client.get(
        f"/reports/{rep_id}", headers={"Authorization": f"Bearer {obs2}"}
    ).json()
    assert detail["report"]["status"] == "rejection_pending_review"
    assert detail["report"]["rejection_reason"] == "Duplicate prank photo from old 2019 election."
    assert detail["audit_log"][-1]["action"] == "REPORT_REJECTED"

    assert (
        step13_client.post(
            f"/reports/{rep_id}/confirm",
            headers={"Authorization": f"Bearer {obs2}"},
        ).status_code
        == 409
    )


def test_rate_limiting_on_signup_login_and_reports(
    step13_client: TestClient,
) -> None:
    # 1. Signup limit: 5/minute -> 6th returns 429
    tokens: list[str] = []
    for i in range(5):
        r = step13_client.post(
            "/auth/signup",
            json={
                "email": f"rl{i}@pollsentry.ng",
                "password": "Password123!",
                "role": "voter",
            },
        )
        assert r.status_code == 201
        tokens.append(r.json()["access_token"])

    r6 = step13_client.post(
        "/auth/signup",
        json={"email": "rl5@pollsentry.ng", "password": "Password123!", "role": "voter"},
    )
    assert r6.status_code == 429
    assert r6.json()["code"] == "RATE_LIMIT_EXCEEDED"

    # 2. Login limit: 10/minute -> 11th returns 429
    for _ in range(10):
        lr = step13_client.post(
            "/auth/login",
            json={"email": "rl0@pollsentry.ng", "password": "Password123!"},
        )
        assert lr.status_code == 200

    lr11 = step13_client.post(
        "/auth/login",
        json={"email": "rl0@pollsentry.ng", "password": "Password123!"},
    )
    assert lr11.status_code == 429
    assert lr11.json()["code"] == "RATE_LIMIT_EXCEEDED"

    # 3. Reports limit: 10/minute -> 11th returns 429
    tok = tokens[0]
    for i in range(10):
        rr = step13_client.post(
            "/reports",
            headers={"Authorization": f"Bearer {tok}"},
            data={
                "polling_unit_name": "Wuse II Primary School",
                "polling_unit_code": "FCT/AMAC/01/001",
                "latitude": "9.0765",
                "longitude": "7.4754",
                "what_happened": f"Rate limit test report #{i}.",
                "category": "other",
                "severity": "low",
            },
        )
        assert rr.status_code == 201

    rr11 = step13_client.post(
        "/reports",
        headers={"Authorization": f"Bearer {tok}"},
        data={
            "polling_unit_name": "Wuse II Primary School",
            "polling_unit_code": "FCT/AMAC/01/001",
            "latitude": "9.0765",
            "longitude": "7.4754",
            "what_happened": "11th report should be rate-limited.",
            "category": "other",
            "severity": "low",
        },
    )
    assert rr11.status_code == 429
    assert rr11.json()["code"] == "RATE_LIMIT_EXCEEDED"

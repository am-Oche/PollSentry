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
def step7_env(tmp_path: Path) -> Generator[TestClient, None, None]:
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


def test_alert_gating_and_public_get_alerts(step7_env: TestClient) -> None:
    voter_tok = _signup(step7_env, "voter.alert@pollsentry.ng", "voter")
    obs_tok = _signup(step7_env, "obs.alert@pollsentry.ng", "observer")

    # 1. Voter creates report
    rep = step7_env.post(
        "/reports",
        headers={"Authorization": f"Bearer {voter_tok}"},
        data={
            "polling_unit_name": "Wuse II Primary School",
            "polling_unit_code": "FCT/AMAC/01/001",
            "latitude": "9.0765",
            "longitude": "7.4754",
            "what_happened": "Two people sharing cash to buy votes near school gate.",
            "category": "vote_buying",
            "severity": "high",
        },
    ).json()["report"]
    report_id = rep["id"]
    assert rep["confirmed_at"] is None

    # 2. Voter cannot trigger alert (403 ROLE_NOT_ALLOWED)
    voter_alert = step7_env.post(
        f"/reports/{report_id}/alert",
        headers={"Authorization": f"Bearer {voter_tok}"},
    )
    assert voter_alert.status_code == 403
    assert voter_alert.json()["code"] == "ROLE_NOT_ALLOWED"

    # 3. Alert BEFORE confirm rejected (409 ALERT_BEFORE_CONFIRM)
    before_confirm = step7_env.post(
        f"/reports/{report_id}/alert",
        headers={"Authorization": f"Bearer {obs_tok}"},
    )
    assert before_confirm.status_code == 409
    assert before_confirm.json()["code"] == "ALERT_BEFORE_CONFIRM"

    # 4. Observer confirms, then alert BEFORE notice check rejected (409 NOTICE_CHECK_REQUIRED)
    conf = step7_env.post(
        f"/reports/{report_id}/confirm",
        headers={"Authorization": f"Bearer {obs_tok}"},
    )
    assert conf.status_code == 200
    expected_confirmed_at = conf.json()["confirmation"]["created_at"]
    assert step7_env.get("/incidents").json()["items"][0]["confirmed_at"] == expected_confirmed_at
    assert (
        step7_env.get(
            f"/reports/{report_id}/status",
            headers={"Authorization": f"Bearer {voter_tok}"},
        ).json()["confirmed_at"]
        == expected_confirmed_at
    )

    before_nc = step7_env.post(
        f"/reports/{report_id}/alert",
        headers={"Authorization": f"Bearer {obs_tok}"},
    )
    assert before_nc.status_code == 409
    assert before_nc.json()["code"] == "NOTICE_CHECK_REQUIRED"

    # 5. Notice check runs, then alert succeeds (201, status="alerted")
    nc = step7_env.post(
        f"/reports/{report_id}/notice-check",
        headers={"Authorization": f"Bearer {obs_tok}"},
    )
    assert nc.status_code == 200

    created_alert = step7_env.post(
        f"/reports/{report_id}/alert",
        headers={"Authorization": f"Bearer {obs_tok}"},
    )
    assert created_alert.status_code == 201
    a_body = created_alert.json()
    assert a_body["status"] == "alerted"
    assert a_body["translations"]["pcm"].startswith("Abeg, for Wuse II Primary School")
    assert "No fear, no fight." in a_body["translations"]["pcm"]

    # Duplicate alert rejected (409 ALERT_ALREADY_EXISTS)
    dup_alert = step7_env.post(
        f"/reports/{report_id}/alert",
        headers={"Authorization": f"Bearer {obs_tok}"},
    )
    assert dup_alert.status_code == 409
    assert dup_alert.json()["code"] == "ALERT_ALREADY_EXISTS"

    # 6. Public GET /alerts requires NO login, defaults to Pidgin, hides reporter identity
    pub_pcm = step7_env.get("/alerts")
    assert pub_pcm.status_code == 200
    pcm_data = pub_pcm.json()
    assert pcm_data["lang"] == "pcm"
    assert pcm_data["total"] == 1
    item = pcm_data["items"][0]
    assert item["confirmed_at"] == expected_confirmed_at
    assert "Abeg, for Wuse II Primary School" in item["text"]
    assert item["audio_url"] is None
    assert "reporter_id" not in item
    assert "voter.alert@pollsentry.ng" not in pub_pcm.text

    # Supports ha, yo, ig, en and filters by lga
    for lang, expected_prefix in (
        ("ha", "Don Allah"),
        ("yo", "Jowo"),
        ("ig", "Biko"),
        ("en", "Notice for"),
    ):
        res = step7_env.get("/alerts", params={"lang": lang, "lga": "AMAC"})
        assert res.status_code == 200
        assert res.json()["lang"] == lang
        assert res.json()["items"][0]["text"].startswith(expected_prefix)

    # Unsupported lang -> 422
    bad_lang = step7_env.get("/alerts", params={"lang": "fr"})
    assert bad_lang.status_code == 422
    assert bad_lang.json()["code"] == "UNSUPPORTED_LANGUAGE"

    # Audit log ends with ALERT_SENT
    detail = step7_env.get(f"/reports/{report_id}").json()
    assert detail["audit_log"][-1]["action"] == "ALERT_SENT"


def test_violence_alert_wording_does_not_tell_voters_to_vote() -> None:
    from app.services.alerts import build_alert_translations

    translations = build_alert_translations(
        "Wuse II Primary School", "violence_intimidation"
    )
    for lang, text in translations.model_dump().items():
        lowered = text.lower()
        assert "go vote" not in lowered, f"{lang} unexpectedly tells voters to vote"
        assert "proceed to vote" not in lowered, f"{lang} unexpectedly tells voters to vote"
        assert "dibo" not in lowered, f"{lang} unexpectedly tells voters to vote"
        assert "kuri'a" not in lowered, f"{lang} unexpectedly tells voters to vote"
        assert "tuo votu" not in lowered, f"{lang} unexpectedly tells voters to vote"
        assert "all-clear" in lowered, f"{lang} missing All-Clear guidance"
        assert "wuse ii primary school" in lowered

import asyncio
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
from app.services.audit import verify_audit_chain
from app.services.storage import StorageService, get_storage_service
from tests.test_auth import FakeSupabaseClient


@pytest.fixture()
def all_clear_client(tmp_path: Path) -> Generator[tuple[TestClient, object], None, None]:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    SQLModel.metadata.create_all(engine)
    with Session(engine) as s:
        seed_database(s)

    fake_sb = FakeSupabaseClient()
    asyncio.run(
        fake_sb.auth.admin.create_user(
            {
                "email": "admin.ac@pollsentry.ng",
                "password": "AdminPassword123!",
                "app_metadata": {"role": "admin"},
            }
        )
    )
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


def test_all_clear_two_person_rule_5_langs_audit_and_demo_isolation(
    all_clear_client: tuple[TestClient, object],
) -> None:
    client, engine = all_clear_client

    voter_tok = client.post(
        "/auth/signup",
        json={"email": "ac.voter@pollsentry.ng", "password": "Password123!", "role": "voter"},
    ).json()["access_token"]
    obs1_tok = client.post(
        "/auth/signup",
        json={"email": "ac.obs1@pollsentry.ng", "password": "Password123!", "role": "observer"},
    ).json()["access_token"]
    obs2_tok = client.post(
        "/auth/signup",
        json={"email": "ac.obs2@pollsentry.ng", "password": "Password123!", "role": "observer"},
    ).json()["access_token"]
    admin_tok = client.post(
        "/auth/login",
        json={"email": "admin.ac@pollsentry.ng", "password": "AdminPassword123!"},
    ).json()["access_token"]

    # Observer 1 submits a report
    created = client.post(
        "/reports",
        headers={"Authorization": f"Bearer {obs1_tok}"},
        data={
            "polling_unit_name": "Wuse II Primary School",
            "polling_unit_code": "FCT/AMAC/01/001",
            "latitude": "9.0765",
            "longitude": "7.4754",
            "what_happened": "Voting halted briefly due to power outage on BVAS charger.",
            "category": "late_start",
            "severity": "medium",
        },
    )
    assert created.status_code == 201
    report_id = created.json()["report"]["id"]

    # Unauthenticated / voter / admin cannot send All-Clear
    assert client.post(f"/reports/{report_id}/all-clear").status_code == 401
    assert (
        client.post(
            f"/reports/{report_id}/all-clear",
            headers={"Authorization": f"Bearer {voter_tok}"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/reports/{report_id}/all-clear",
            headers={"Authorization": f"Bearer {admin_tok}"},
        ).status_code
        == 403
    )

    # Different observer (obs2) cannot send All-Clear BEFORE Alert
    before_alert = client.post(
        f"/reports/{report_id}/all-clear",
        headers={"Authorization": f"Bearer {obs2_tok}"},
    )
    assert before_alert.status_code == 409
    assert before_alert.json()["code"] == "ALL_CLEAR_BEFORE_ALERT"

    # obs2 confirms -> notice-check -> sends Alert
    assert (
        client.post(
            f"/reports/{report_id}/confirm",
            headers={"Authorization": f"Bearer {obs2_tok}"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/reports/{report_id}/notice-check",
            headers={"Authorization": f"Bearer {obs2_tok}"},
        ).status_code
        == 200
    )
    # Still blocked on confirmed before Alert!
    assert (
        client.post(
            f"/reports/{report_id}/all-clear",
            headers={"Authorization": f"Bearer {obs2_tok}"},
        ).status_code
        == 409
    )

    assert (
        client.post(
            f"/reports/{report_id}/alert",
            headers={"Authorization": f"Bearer {obs2_tok}"},
        ).status_code
        == 201
    )

    # Reporter (obs1, even though role=observer) CANNOT send All-Clear on own report
    self_ac = client.post(
        f"/reports/{report_id}/all-clear",
        headers={"Authorization": f"Bearer {obs1_tok}"},
    )
    assert self_ac.status_code == 403
    assert self_ac.json()["code"] == "SELF_ALL_CLEAR_FORBIDDEN"

    # Different observer (obs2) sends All-Clear -> 201 + audit entry
    ac_res = client.post(
        f"/reports/{report_id}/all-clear",
        headers={"Authorization": f"Bearer {obs2_tok}"},
    )
    assert ac_res.status_code == 201
    ac_body = ac_res.json()
    assert ac_body["report_id"] == report_id
    assert ac_body["audit_hash"]
    assert "All clear at Wuse II Primary School" in ac_body["translations"]["en"]
    assert "All clear for Wuse II Primary School" in ac_body["translations"]["pcm"]

    # Duplicate All-Clear blocked
    dup_ac = client.post(
        f"/reports/{report_id}/all-clear",
        headers={"Authorization": f"Bearer {obs2_tok}"},
    )
    assert dup_ac.status_code == 409
    assert dup_ac.json()["code"] == "ALL_CLEAR_ALREADY_EXISTS"

    # Report detail shows has_all_clear, all_clear, and ALL_CLEAR_SENT audit row
    detail = client.get(f"/reports/{report_id}").json()
    assert detail["report"]["has_all_clear"] is True
    assert detail["all_clear"]["id"] == ac_body["id"]
    assert any(entry["action"] == "ALL_CLEAR_SENT" for entry in detail["audit_log"])

    # Public GET /alerts returns both danger alert and ALL-CLEAR in all 5 languages without PII
    expected_snippets = {
        "pcm": "All clear for Wuse II Primary School",
        "ha": "Komai ya daidaita a Wuse II Primary School",
        "yo": "Ohun gbogbo ti pada si deede ni Wuse II Primary School",
        "ig": "Ihe niile adila mma na Wuse II Primary School",
        "en": "All clear at Wuse II Primary School. Voting has resumed. You can return to your polling unit.",
    }
    for lang, snippet in expected_snippets.items():
        pub = client.get("/alerts", params={"lang": lang})
        assert pub.status_code == 200
        items = pub.json()["items"]
        all_clears = [i for i in items if i["alert_type"] == "all_clear"]
        assert len(all_clears) == 1
        assert snippet in all_clears[0]["text"]
        assert "ac.obs1@pollsentry.ng" not in pub.text

    # Demo Mode All-Clear works on seeded alerted report and never mixes with real alerts
    demo_reports = client.get("/demo/reports").json()["items"]
    alerted_demo = next(r for r in demo_reports if r["status"] == "alerted")
    demo_ac = client.post(f"/demo/reports/{alerted_demo['id']}/all-clear")
    assert demo_ac.status_code == 201

    demo_alerts = client.get("/demo/alerts", params={"lang": "pcm"}).json()["items"]
    assert any(
        i["alert_type"] == "all_clear" and i["polling_unit_name"] == alerted_demo["polling_unit_name"]
        for i in demo_alerts
    )

    # Real /alerts still has ONLY the 1 real all_clear (no Maitama demo all_clear)
    real_alerts = client.get("/alerts", params={"lang": "pcm"}).json()["items"]
    assert all(i["polling_unit_name"] != alerted_demo["polling_unit_name"] for i in real_alerts)

    # Demo reset clears demo All-Clear cleanly
    assert client.post("/demo/reset").status_code == 200
    after_reset_demo_alerts = client.get("/demo/alerts", params={"lang": "pcm"}).json()["items"]
    assert all(i["alert_type"] != "all_clear" for i in after_reset_demo_alerts)

    # Global hash-chained audit_log remains VALID
    with Session(engine) as s:  # type: ignore[arg-type]
        assert verify_audit_chain(s).status == "VALID"

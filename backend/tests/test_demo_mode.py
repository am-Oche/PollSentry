import asyncio
from collections.abc import Generator
from pathlib import Path
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, select

from app.api.deps import get_db
from app.core.auth import get_supabase_client
from app.db.seed import seed_database
from app.main import app
from app.models.tables import Report
from app.services.audit import verify_audit_chain
from app.services.storage import StorageService, get_storage_service
from tests.test_auth import FakeSupabaseClient


@pytest.fixture()
def demo_client(tmp_path: Path) -> Generator[tuple[TestClient, object], None, None]:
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
                "email": "admin.demo@pollsentry.ng",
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


def test_demo_mode_full_flow_isolation_and_reset(
    demo_client: tuple[TestClient, object],
) -> None:
    client, engine = demo_client

    # 1. Seeded demo data is available without login
    demo_list = client.get("/demo/reports")
    assert demo_list.status_code == 200
    assert demo_list.json()["total"] == 4
    assert all(r["is_demo"] is True for r in demo_list.json()["items"])

    # 2. Real endpoints NEVER include demo reports or demo alerts
    real_reports = client.get("/reports")
    assert real_reports.status_code == 200
    assert real_reports.json()["total"] == 0

    real_alerts = client.get("/alerts")
    assert real_alerts.status_code == 200
    assert real_alerts.json()["total"] == 0

    seeded_demo_id = demo_list.json()["items"][0]["id"]
    assert client.get(f"/reports/{seeded_demo_id}").status_code == 404

    # 3. Create a real report and verify it NEVER appears in /demo/reports
    voter_tok = client.post(
        "/auth/signup",
        json={"email": "real.voter@pollsentry.ng", "password": "Password123!", "role": "voter"},
    ).json()["access_token"]
    real_created = client.post(
        "/reports",
        headers={"Authorization": f"Bearer {voter_tok}"},
        data={
            "polling_unit_name": "Garki Model Primary School",
            "polling_unit_code": "FCT/AMAC/02/004",
            "latitude": "9.0333",
            "longitude": "7.4889",
            "what_happened": "Real election incident that must stay separate from demo.",
            "category": "late_start",
            "severity": "low",
        },
    )
    assert real_created.status_code == 201
    real_id = real_created.json()["report"]["id"]
    assert real_created.json()["report"]["is_demo"] is False
    assert client.get(f"/demo/reports/{real_id}").status_code == 404
    assert all(r["id"] != real_id for r in client.get("/demo/reports").json()["items"])

    # 4. Judge creates a demo report without login -> marked is_demo=True in DB
    demo_created = client.post(
        "/demo/reports",
        data={
            "polling_unit_name": "Bwari Town Hall",
            "polling_unit_code": "FCT/BWR/02/006",
            "latitude": "9.2845",
            "longitude": "7.3792",
            "what_happened": "Voting has not started at 9:30 AM and queue is growing.",
            "category": "late_start",
            "severity": "high",
        },
    )
    assert demo_created.status_code == 201
    new_demo_id = demo_created.json()["report"]["id"]
    assert demo_created.json()["report"]["is_demo"] is True

    with Session(engine) as s:  # type: ignore[arg-type]
        db_row = s.get(Report, UUID(new_demo_id))
        assert db_row is not None
        assert db_row.is_demo is True

    # Real reports still only contain the 1 real report
    assert client.get("/reports").json()["total"] == 1

    # 5. Cannot alert before confirm; demo observer confirms -> notice check -> alert in 5 langs
    assert client.post(f"/demo/reports/{new_demo_id}/alert").status_code == 409
    assert client.post(f"/demo/reports/{new_demo_id}/confirm", json={"note": "Confirmed on site."}).status_code == 200
    assert client.post(f"/demo/reports/{new_demo_id}/notice-check").status_code == 200
    alert_res = client.post(f"/demo/reports/{new_demo_id}/alert")
    assert alert_res.status_code == 201

    for lang in ("pcm", "ha", "yo", "ig", "en"):
        pub = client.get("/demo/alerts", params={"lang": lang})
        assert pub.status_code == 200
        assert pub.json()["total"] == 2
        assert any("Bwari Town Hall" in item["text"] for item in pub.json()["items"])
        assert "demo-voter@pollsentry.ng" not in pub.text

    # 6. Two-person rule enforced on demo observer's own seeded report (Kubwa Phase II)
    kubwa = next(
        r for r in client.get("/demo/reports").json()["items"]
        if r["polling_unit_code"] == "FCT/BWR/01/002"
    )
    self_confirm = client.post(f"/demo/reports/{kubwa['id']}/confirm")
    assert self_confirm.status_code == 403
    assert self_confirm.json()["code"] == "SELF_CONFIRMATION_FORBIDDEN"

    # 7. Reset Demo clears custom demo reports, restores seeded demo data, keeps real data & audit chain valid
    reset_res = client.post("/demo/reset")
    assert reset_res.status_code == 200
    assert reset_res.json()["ok"] is True
    assert reset_res.json()["reports_seeded"] == 4

    after_reset_reports = client.get("/demo/reports").json()
    assert after_reset_reports["total"] == 4
    assert all(r["id"] != new_demo_id for r in after_reset_reports["items"])
    assert client.get(f"/demo/reports/{new_demo_id}").status_code == 404
    assert client.get("/demo/alerts", params={"lang": "pcm"}).json()["total"] == 1
    assert client.get("/reports").json()["total"] == 1

    with Session(engine) as s:  # type: ignore[arg-type]
        assert verify_audit_chain(s).status == "VALID"
        all_reports = s.exec(select(Report)).all()
        assert len(all_reports) >= 5

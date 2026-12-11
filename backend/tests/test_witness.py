from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, select

from app.api.deps import get_db
from app.core.auth import get_supabase_client
from app.db.seed import seed_database
from app.main import app
from app.models.tables import AuditLog
from app.services.audit import verify_audit_chain
from app.services.storage import StorageService, get_storage_service
from tests.test_auth import FakeSupabaseClient


@pytest.fixture()
def witness_env(tmp_path: Path) -> Generator[tuple[TestClient, object], None, None]:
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


def test_witness_toggle_never_alerts_no_pii_and_demo_isolation(
    witness_env: tuple[TestClient, object],
) -> None:
    client, engine = witness_env

    reporter_tok = _signup(client, "reporter.witness@pollsentry.ng", "voter")
    voter2_tok = _signup(client, "voter2.witness@pollsentry.ng", "voter")
    voter3_tok = _signup(client, "voter3.witness@pollsentry.ng", "voter")
    observer_tok = _signup(client, "observer.witness@pollsentry.ng", "observer")

    created = client.post(
        "/reports",
        headers={"Authorization": f"Bearer {reporter_tok}"},
        data={
            "polling_unit_name": "Wuse II Primary School",
            "polling_unit_code": "FCT/AMAC/01/001",
            "latitude": "9.0765",
            "longitude": "7.4754",
            "what_happened": "BVAS battery died and accreditation stopped at the gate.",
            "category": "late_start",
            "severity": "medium",
        },
    )
    assert created.status_code == 201
    report_id = created.json()["report"]["id"]
    assert created.json()["report"]["witness_count"] == 0
    assert created.json()["report"]["witnessed_by_me"] is False

    # Anonymous call cannot toggle real witness (anti-spam auth requirement)
    anon = client.post(f"/reports/{report_id}/witness")
    assert anon.status_code == 401

    # Tap once -> adds 1
    w1 = client.post(
        f"/reports/{report_id}/witness",
        headers={"Authorization": f"Bearer {voter2_tok}"},
    )
    assert w1.status_code == 200
    assert w1.json()["witness_count"] == 1
    assert w1.json()["witnessed_by_me"] is True
    assert set(w1.json().keys()) == {
        "report_id",
        "witness_count",
        "witnessed_by_me",
        "audit_hash",
    }

    # Voter 3 taps once -> count becomes 2
    w2 = client.post(
        f"/reports/{report_id}/witness",
        headers={"Authorization": f"Bearer {voter3_tok}"},
    )
    assert w2.status_code == 200
    assert w2.json()["witness_count"] == 2
    assert w2.json()["witnessed_by_me"] is True

    # Multiple witnesses MUST NOT confirm or trigger an alert
    rep_after_witness = client.get(f"/reports/{report_id}").json()
    assert rep_after_witness["report"]["status"] == "reported"
    assert rep_after_witness["report"]["witness_count"] == 2
    assert rep_after_witness["report"]["witnessed_by_me"] is False

    early_alert = client.post(
        f"/reports/{report_id}/alert",
        headers={"Authorization": f"Bearer {observer_tok}"},
    )
    assert early_alert.status_code == 409
    assert early_alert.json()["code"] == "ALERT_BEFORE_CONFIRM"
    assert client.get("/alerts").json()["total"] == 0

    # Same voter tapping again removes their witness (toggle -> count 1)
    w_remove = client.post(
        f"/reports/{report_id}/witness",
        headers={"Authorization": f"Bearer {voter2_tok}"},
    )
    assert w_remove.status_code == 200
    assert w_remove.json()["witness_count"] == 1
    assert w_remove.json()["witnessed_by_me"] is False

    # Observer sees count before confirming, confirms + notice checks + sends alert
    obs_detail = client.get(
        f"/reports/{report_id}",
        headers={"Authorization": f"Bearer {observer_tok}"},
    )
    assert obs_detail.status_code == 200
    assert obs_detail.json()["report"]["witness_count"] == 1

    assert (
        client.post(
            f"/reports/{report_id}/confirm",
            headers={"Authorization": f"Bearer {observer_tok}"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/reports/{report_id}/notice-check",
            headers={"Authorization": f"Bearer {observer_tok}"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/reports/{report_id}/alert",
            headers={"Authorization": f"Bearer {observer_tok}"},
        ).status_code
        == 201
    )

    # Alerts screen receives witness_count without any voter PII
    alerts_anon = client.get("/alerts").json()
    assert alerts_anon["total"] == 1
    assert alerts_anon["items"][0]["witness_count"] == 1
    assert alerts_anon["items"][0]["witnessed_by_me"] is False
    alerts_v3 = client.get(
        "/alerts",
        headers={"Authorization": f"Bearer {voter3_tok}"},
    ).json()
    assert alerts_v3["items"][0]["witnessed_by_me"] is True
    serialized_alerts = str(alerts_anon) + str(alerts_v3)
    assert "voter2.witness@pollsentry.ng" not in serialized_alerts
    assert "voter3.witness@pollsentry.ng" not in serialized_alerts

    # Demo Mode: toggle works with no login, never mixes with real data, and Reset Demo clears
    demo_reports = client.get("/demo/reports").json()["items"]
    assert all(r["witness_count"] == 0 for r in demo_reports)
    demo_alerted = next(r for r in demo_reports if r["status"] == "alerted")

    # Cross-isolation: real witness endpoint rejects demo report ID
    cross = client.post(
        f"/reports/{demo_alerted['id']}/witness",
        headers={"Authorization": f"Bearer {voter2_tok}"},
    )
    assert cross.status_code == 404

    demo_add = client.post(f"/demo/reports/{demo_alerted['id']}/witness")
    assert demo_add.status_code == 200
    assert demo_add.json()["witness_count"] == 1
    assert demo_add.json()["witnessed_by_me"] is True

    demo_alerts = client.get("/demo/alerts").json()["items"]
    assert demo_alerts[0]["witness_count"] == 1
    assert demo_alerts[0]["witnessed_by_me"] is True

    # Real alert witness_count stayed 1 (unaffected by demo witness)
    assert client.get("/alerts").json()["items"][0]["witness_count"] == 1

    # Demo toggle again removes demo witness cleanly
    demo_rem = client.post(f"/demo/reports/{demo_alerted['id']}/witness")
    assert demo_rem.status_code == 200
    assert demo_rem.json()["witness_count"] == 0
    assert demo_rem.json()["witnessed_by_me"] is False

    # Re-add demo witness then Reset Demo -> cleared
    assert client.post(f"/demo/reports/{demo_alerted['id']}/witness").json()["witness_count"] == 1
    assert client.post("/demo/reset").status_code == 200
    demo_after_reset = client.get("/demo/alerts").json()["items"]
    assert demo_after_reset[0]["witness_count"] == 0
    assert demo_after_reset[0]["witnessed_by_me"] is False

    # Hash-chained audit log integrity + no PII in witness audit logs
    with Session(engine) as s:  # type: ignore[arg-type]
        integrity = verify_audit_chain(s)
        assert integrity.status == "VALID"
        witness_logs = s.exec(
            select(AuditLog).where(
                AuditLog.action.in_(["WITNESS_ADDED", "WITNESS_REMOVED"])  # type: ignore[attr-defined]
            )
        ).all()
        assert len(witness_logs) >= 4
        assert all(
            entry.event_data.startswith("witness_count=")
            and "@" not in entry.event_data
            for entry in witness_logs
        )

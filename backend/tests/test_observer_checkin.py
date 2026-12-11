import asyncio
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
from app.models.tables import AuditLog, ObserverCheckIn
from app.services.audit import verify_audit_chain
from app.services.storage import StorageService, get_storage_service
from tests.test_auth import FakeSupabaseClient


@pytest.fixture()
def checkin_client(tmp_path: Path) -> Generator[tuple[TestClient, object], None, None]:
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
                "email": "admin.ci@pollsentry.ng",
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


def test_observer_checkin_roles_privacy_switching_history_and_demo_isolation(
    checkin_client: tuple[TestClient, object],
) -> None:
    client, engine = checkin_client

    voter_tok = client.post(
        "/auth/signup",
        json={"email": "ci.voter@pollsentry.ng", "password": "Password123!", "role": "voter"},
    ).json()["access_token"]
    obs_tok = client.post(
        "/auth/signup",
        json={
            "email": "ci.observer@pollsentry.ng",
            "password": "Password123!",
            "role": "observer",
            "polling_unit_code": "FCT/AMAC/01/001",
        },
    ).json()["access_token"]
    admin_tok = client.post(
        "/auth/login",
        json={"email": "admin.ci@pollsentry.ng", "password": "AdminPassword123!"},
    ).json()["access_token"]

    # 1. Unauthenticated, voter, and admin cannot check in or check out
    assert client.post("/observer-checkins/check-in", json={"polling_unit_code": "FCT/AMAC/01/001"}).status_code == 401
    assert (
        client.post(
            "/observer-checkins/check-in",
            headers={"Authorization": f"Bearer {voter_tok}"},
            json={"polling_unit_code": "FCT/AMAC/01/001"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/observer-checkins/check-in",
            headers={"Authorization": f"Bearer {admin_tok}"},
            json={"polling_unit_code": "FCT/AMAC/01/001"},
        ).status_code
        == 403
    )

    # 2. GPS is optional; observer checks in at Wuse II without GPS
    ci1 = client.post(
        "/observer-checkins/check-in",
        headers={"Authorization": f"Bearer {obs_tok}"},
        json={"polling_unit_code": "FCT/AMAC/01/001"},
    )
    assert ci1.status_code == 201
    assert ci1.json()["is_active"] is True
    assert ci1.json()["latitude"] is None
    assert ci1.json()["audit_hash"]

    # Duplicate check-in at same unit rejected
    assert (
        client.post(
            "/observer-checkins/check-in",
            headers={"Authorization": f"Bearer {obs_tok}"},
            json={"polling_unit_code": "FCT/AMAC/01/001"},
        ).status_code
        == 409
    )

    # 3. Public /polling-units shows observer_present=True + time, NEVER observer PII
    pu_resp = client.get("/polling-units")
    assert pu_resp.status_code == 200
    assert "ci.observer@pollsentry.ng" not in pu_resp.text
    wuse = next(p for p in pu_resp.json()["items"] if p["code"] == "FCT/AMAC/01/001")
    assert wuse["observer_present"] is True
    assert wuse["observer_checked_in_at"] is not None
    garki = next(p for p in pu_resp.json()["items"] if p["code"] == "FCT/AMAC/02/004")
    assert garki["observer_present"] is False

    # 4. Checking in at a new unit (with optional GPS) auto-checks out of old unit & keeps history
    ci2 = client.post(
        "/observer-checkins/check-in",
        headers={"Authorization": f"Bearer {obs_tok}"},
        json={"polling_unit_code": "FCT/AMAC/02/004", "latitude": 9.0333, "longitude": 7.4889},
    )
    assert ci2.status_code == 201
    assert ci2.json()["latitude"] == 9.0333

    pu_after_switch = client.get("/polling-units").json()["items"]
    assert next(p for p in pu_after_switch if p["code"] == "FCT/AMAC/01/001")["observer_present"] is False
    assert next(p for p in pu_after_switch if p["code"] == "FCT/AMAC/02/004")["observer_present"] is True

    me = client.get("/observer-checkins/me", headers={"Authorization": f"Bearer {obs_tok}"}).json()
    assert me["active"]["polling_unit_code"] == "FCT/AMAC/02/004"
    assert len(me["history"]) == 2
    assert me["history"][1]["checked_out_at"] is not None

    # 5. Explicit Check Out keeps history and clears presence
    co = client.post("/observer-checkins/check-out", headers={"Authorization": f"Bearer {obs_tok}"})
    assert co.status_code == 200
    assert co.json()["is_active"] is False
    assert co.json()["checked_out_at"] is not None
    assert client.post("/observer-checkins/check-out", headers={"Authorization": f"Bearer {obs_tok}"}).status_code == 409

    # 6. Admin sees which observer checked in; voter cannot access admin endpoint
    assert client.get("/admin/observer-checkins", headers={"Authorization": f"Bearer {voter_tok}"}).status_code == 403
    admin_cis = client.get("/admin/observer-checkins", headers={"Authorization": f"Bearer {admin_tok}"})
    assert admin_cis.status_code == 200
    assert admin_cis.json()["total"] == 2
    assert all(item["observer_email"] == "ci.observer@pollsentry.ng" for item in admin_cis.json()["items"])

    # 7. Demo Mode check-in/out works without login, never mixes with real check-ins, Reset Demo clears it
    demo_ci = client.post(
        "/demo/observer-checkins/check-in",
        json={"polling_unit_code": "FCT/BWR/01/002"},
    )
    assert demo_ci.status_code == 201
    demo_pus = client.get("/demo/polling-units").json()["items"]
    assert next(p for p in demo_pus if p["code"] == "FCT/BWR/01/002")["observer_present"] is True

    # Real polling units & admin check-ins remain untouched by demo check-in
    real_pus = client.get("/polling-units").json()["items"]
    assert next(p for p in real_pus if p["code"] == "FCT/BWR/01/002")["observer_present"] is False
    assert client.get("/admin/observer-checkins", headers={"Authorization": f"Bearer {admin_tok}"}).json()["total"] == 2

    # Reset Demo clears demo check-ins
    assert client.post("/demo/reset").status_code == 200
    demo_me = client.get("/demo/observer-checkins/me").json()
    assert demo_me["active"] is None
    assert demo_me["history"] == []
    demo_pus_after_reset = client.get("/demo/polling-units").json()["items"]
    assert next(p for p in demo_pus_after_reset if p["code"] == "FCT/BWR/01/002")["observer_present"] is False

    # 8. History kept in DB and audit chain remains VALID
    with Session(engine) as s:  # type: ignore[arg-type]
        assert verify_audit_chain(s).status == "VALID"
        actions = [a.action for a in s.exec(select(AuditLog)).all()]
        assert "OBSERVER_CHECKED_IN" in actions
        assert "OBSERVER_CHECKED_OUT" in actions
        assert len(s.exec(select(ObserverCheckIn)).all()) == 3

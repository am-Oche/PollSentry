import json
import subprocess
import sys
from collections.abc import Generator
from pathlib import Path

import pytest
from bh_fastapi_audit import AuditMiddleware, JsonlFileSink, verify_chain
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, select

from app.api.deps import get_db
from app.api.main import api_router
from app.core.auth import get_supabase_client
from app.db.seed import seed_database
from app.main import app, create_audit_middleware_config
from app.models.tables import AuditLog
from app.services.audit import verify_audit_chain
from app.services.storage import StorageService, get_storage_service
from tests.test_auth import FakeSupabaseClient


@pytest.fixture()
def step9_env(tmp_path: Path) -> Generator[dict[str, object], None, None]:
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
        yield {"client": client, "engine": engine}

    app.dependency_overrides.clear()


def test_audit_log_chain_valid_and_detects_tampering(
    step9_env: dict[str, object],
) -> None:
    client: TestClient = step9_env["client"]  # type: ignore[assignment]
    engine = step9_env["engine"]

    voter = client.post(
        "/auth/signup",
        json={"email": "voter.audit@pollsentry.ng", "password": "Password123!", "role": "voter"},
    ).json()["access_token"]
    obs = client.post(
        "/auth/signup",
        json={"email": "obs.audit@pollsentry.ng", "password": "Password123!", "role": "observer"},
    ).json()["access_token"]

    rep_id = client.post(
        "/reports",
        headers={"Authorization": f"Bearer {voter}"},
        data={
            "polling_unit_name": "Bwari Town Hall",
            "polling_unit_code": "FCT/BWR/02/006",
            "latitude": "9.2845",
            "longitude": "7.3792",
            "what_happened": "BVAS device battery low.",
            "category": "missing_materials",
            "severity": "medium",
        },
        files={"photo": ("bvas.jpg", b"jpeg-bytes", "image/jpeg")},
    ).json()["report"]["id"]

    client.post(f"/reports/{rep_id}/confirm", headers={"Authorization": f"Bearer {obs}"})
    client.post(f"/reports/{rep_id}/notice-check", headers={"Authorization": f"Bearer {obs}"})
    client.post(f"/reports/{rep_id}/alert", headers={"Authorization": f"Bearer {obs}"})

    # 1. Verify chain is VALID
    with Session(engine) as session:  # type: ignore[arg-type]
        valid = verify_audit_chain(session)
        assert valid.status == "VALID"
        assert valid.checked_count == 4
        assert valid.head_hash is not None

        # 2. Mutate one row (simulating DB tampering)
        target = session.exec(
            select(AuditLog).where(AuditLog.action == "REPORT_CONFIRMED")
        ).first()
        assert target is not None
        target.event_data = "tampered-record"
        session.add(target)
        session.commit()

        compromised = verify_audit_chain(session)
        assert compromised.status == "COMPROMISED"
        assert compromised.broken_entry_id == str(target.id)


def test_bh_fastapi_audit_middleware_and_cli_verify(tmp_path: Path) -> None:
    jsonl_path = tmp_path / "audit_chain.jsonl"
    isolated_app = FastAPI()
    isolated_app.add_middleware(
        AuditMiddleware,
        sink=JsonlFileSink(jsonl_path),
        config=create_audit_middleware_config(),
    )
    isolated_app.include_router(api_router)

    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    SQLModel.metadata.create_all(engine)
    with Session(engine) as s:
        seed_database(s)
    fake_sb = FakeSupabaseClient()

    isolated_app.dependency_overrides[get_db] = lambda: Session(engine)
    isolated_app.dependency_overrides[get_supabase_client] = lambda: fake_sb

    with TestClient(isolated_app) as client:
        tok = client.post(
            "/auth/signup",
            json={"email": "bh.audit@pollsentry.ng", "password": "Password123!", "role": "voter"},
        ).json()["access_token"]
        client.post(
            "/reports",
            headers={"Authorization": f"Bearer {tok}"},
            data={
                "polling_unit_name": "Bwari Town Hall",
                "polling_unit_code": "FCT/BWR/02/006",
                "latitude": "9.2845",
                "longitude": "7.3792",
                "what_happened": "Late arrival of ballot papers.",
                "category": "late_start",
                "severity": "medium",
            },
        )

    events = [
        json.loads(line)
        for line in jsonl_path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    assert any(e.get("action", {}).get("name") == "REPORT_CREATED" for e in events)
    assert verify_chain(events).result == "PASS"

    bh_audit_exe = Path(sys.executable).parent / "bh-audit.exe"
    ok_proc = subprocess.run(
        [str(bh_audit_exe), "--source", "file", "--path", str(jsonl_path)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert ok_proc.returncode == 0

    # Tamper with one JSONL event and re-verify
    events[-1]["action"]["name"] = "TAMPERED_ACTION"
    jsonl_path.write_text(
        "\n".join(json.dumps(e) for e in events) + "\n", encoding="utf-8"
    )
    assert verify_chain(events).result != "PASS"

    bad_proc = subprocess.run(
        [str(bh_audit_exe), "--source", "file", "--path", str(jsonl_path)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert bad_proc.returncode != 0

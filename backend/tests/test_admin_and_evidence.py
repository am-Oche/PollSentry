import asyncio
import json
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
def step10_env(tmp_path: Path) -> Generator[dict[str, object], None, None]:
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
                "email": "admin@pollsentry.ng",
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
        yield {"client": client, "tmp_path": tmp_path}

    app.dependency_overrides.clear()


def test_admin_dashboard_and_evidence_pack_export(
    step10_env: dict[str, object],
) -> None:
    client: TestClient = step10_env["client"]  # type: ignore[assignment]
    tmp_path: Path = step10_env["tmp_path"]  # type: ignore[assignment]

    voter = client.post(
        "/auth/signup",
        json={"email": "voter10@pollsentry.ng", "password": "Password123!", "role": "voter"},
    ).json()["access_token"]
    obs = client.post(
        "/auth/signup",
        json={"email": "obs10@pollsentry.ng", "password": "Password123!", "role": "observer"},
    ).json()["access_token"]
    admin = client.post(
        "/auth/login",
        json={"email": "admin@pollsentry.ng", "password": "AdminPassword123!"},
    ).json()["access_token"]

    # Create two reports (one confirmed+alerted, one reported)
    rep1_id = client.post(
        "/reports",
        headers={"Authorization": f"Bearer {voter}"},
        data={
            "polling_unit_name": "Maitama GSS Gate",
            "polling_unit_code": "FCT/AMAC/03/012",
            "latitude": "9.0928",
            "longitude": "7.4981",
            "what_happened": "Flyer claims voting closes at 12 noon instead of 2:30 PM.",
            "category": "fake_inec_notice",
            "severity": "high",
        },
        files={"photo": ("flyer.jpg", b"maitama-flyer-bytes", "image/jpeg")},
    ).json()["report"]["id"]

    client.post(
        f"/reports/{rep1_id}/confirm",
        headers={"Authorization": f"Bearer {obs}"},
        json={"note": "Confirmed on site at Maitama GSS Gate."},
    )
    client.post(f"/reports/{rep1_id}/notice-check", headers={"Authorization": f"Bearer {obs}"})
    client.post(f"/reports/{rep1_id}/alert", headers={"Authorization": f"Bearer {obs}"})

    client.post(
        "/reports",
        headers={"Authorization": f"Bearer {voter}"},
        data={
            "polling_unit_name": "Kubwa Phase II Primary School",
            "polling_unit_code": "FCT/BWR/01/002",
            "latitude": "9.1538",
            "longitude": "7.3396",
            "what_happened": "Long queue and slow accreditation.",
            "category": "late_start",
            "severity": "low",
        },
    )

    # Non-admins cannot access admin endpoints
    assert client.get("/admin/reports").status_code == 401
    assert (
        client.get(
            "/admin/reports", headers={"Authorization": f"Bearer {voter}"}
        ).status_code
        == 403
    )
    assert (
        client.get(
            f"/reports/{rep1_id}/evidence-pack",
            headers={"Authorization": f"Bearer {obs}"},
        ).status_code
        == 403
    )

    # Admin filters all reports
    all_res = client.get("/admin/reports", headers={"Authorization": f"Bearer {admin}"})
    assert all_res.status_code == 200
    assert all_res.json()["total"] == 2
    assert all_res.json()["status_counts"] == {
        "reported": 1,
        "confirmed": 0,
        "alerted": 1,
        "rejection_pending_review": 0,
        "rejected": 0,
    }

    bwari = client.get(
        "/admin/reports",
        headers={"Authorization": f"Bearer {admin}"},
        params={"lga": "Bwari", "severity": "low"},
    )
    assert bwari.status_code == 200
    assert bwari.json()["total"] == 1
    assert bwari.json()["items"][0]["polling_unit_code"] == "FCT/BWR/01/002"

    # Admin exports evidence pack as downloadable file
    pack_res = client.get(
        f"/reports/{rep1_id}/evidence-pack",
        headers={"Authorization": f"Bearer {admin}"},
    )
    assert pack_res.status_code == 200
    assert f"pollsentry-evidence-{rep1_id}.json" in pack_res.headers.get(
        "content-disposition", ""
    )

    export_file = tmp_path / f"pollsentry-evidence-{rep1_id}.json"
    export_file.write_bytes(pack_res.content)
    pack = json.loads(export_file.read_text(encoding="utf-8"))

    assert pack["report"]["id"] == rep1_id
    assert pack["report"]["photo_sha256"]
    assert len(pack["confirmations"]) == 1
    assert pack["notice_check"]["result"] == "matched"
    assert pack["alert"]["translations"]["pcm"].startswith("Abeg, for Maitama GSS Gate")
    assert [a["action"] for a in pack["audit_log"]] == [
        "REPORT_CREATED",
        "REPORT_CONFIRMED",
        "NOTICE_CHECKED",
        "ALERT_SENT",
        "EVIDENCE_EXPORTED",
    ]
    assert pack["audit_chain_integrity"]["status"] == "VALID"

    # Missing report -> 404
    missing = client.get(
        f"/reports/{uuid4()}/evidence-pack",
        headers={"Authorization": f"Bearer {admin}"},
    )
    assert missing.status_code == 404

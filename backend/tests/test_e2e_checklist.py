import asyncio
import hashlib
from collections.abc import Generator
from pathlib import Path

import pytest
import yaml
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
def e2e_client(tmp_path: Path) -> Generator[TestClient, None, None]:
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
                "email": "admin.e2e@pollsentry.ng",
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
        yield client

    app.dependency_overrides.clear()


def test_full_e2e_step12_checklist(e2e_client: TestClient) -> None:
    # 1. /health returns {"ok": true}
    health = e2e_client.get("/health")
    assert health.status_code == 200
    assert health.json() == {"ok": True}

    # 2. Every path in openapi.yaml is mounted in the FastAPI app
    contract_path = Path(__file__).resolve().parents[2] / "openapi.yaml"
    contract = yaml.safe_load(contract_path.read_text(encoding="utf-8"))
    live_paths = set(e2e_client.get("/openapi.json").json()["paths"].keys())
    missing_paths = set(contract["paths"].keys()) - live_paths
    assert not missing_paths, f"Missing openapi.yaml paths in FastAPI: {missing_paths}"

    # 3. Signup / login + JWT protection
    assert e2e_client.post("/reports").status_code == 401
    voter_tok = e2e_client.post(
        "/auth/signup",
        json={
            "email": "e2e.voter@pollsentry.ng",
            "password": "Password123!",
            "role": "voter",
        },
    ).json()["access_token"]
    obs1_tok = e2e_client.post(
        "/auth/signup",
        json={
            "email": "e2e.obs1@pollsentry.ng",
            "password": "Password123!",
            "role": "observer",
        },
    ).json()["access_token"]
    obs2_tok = e2e_client.post(
        "/auth/signup",
        json={
            "email": "e2e.obs2@pollsentry.ng",
            "password": "Password123!",
            "role": "observer",
        },
    ).json()["access_token"]
    admin_tok = e2e_client.post(
        "/auth/login",
        json={"email": "admin.e2e@pollsentry.ng", "password": "AdminPassword123!"},
    ).json()["access_token"]

    # 4. Polling units search works
    pu_res = e2e_client.get("/polling-units", params={"q": "Wuse"})
    assert pu_res.status_code == 200
    pu = pu_res.json()["items"][0]

    # 5. Report created with photo SHA-256 + voice note -> appears on GET /reports + voice playback
    photo_bytes = b"e2e-photo-evidence"
    wav_bytes = b"RIFF\x24\x00\x00\x00WAVEfmt \x10\x00\x00\x00\x01\x00\x01\x00"
    created = e2e_client.post(
        "/reports",
        headers={"Authorization": f"Bearer {obs1_tok}"},
        data={
            "polling_unit_name": pu["name"],
            "polling_unit_code": pu["code"],
            "latitude": str(pu["latitude"]),
            "longitude": str(pu["longitude"]),
            "what_happened": "Flyer claims voting closes at 12 noon instead of 2:30 PM.",
            "category": "fake_inec_notice",
            "severity": "high",
        },
        files=[
            ("photo", ("flyer.jpg", photo_bytes, "image/jpeg")),
            ("voice", ("note.wav", wav_bytes, "audio/wav")),
        ],
    )
    assert created.status_code == 201
    report = created.json()["report"]
    assert report["photo_sha256"] == hashlib.sha256(photo_bytes).hexdigest()

    listed = e2e_client.get("/reports")
    assert listed.status_code == 200
    assert any(r["id"] == report["id"] for r in listed.json()["items"])

    voice_res = e2e_client.get(report["voice_url"])
    assert voice_res.status_code == 200
    assert voice_res.content == wav_bytes

    # 6. Alert before confirm rejected; same user & voter confirm rejected; second observer confirms
    assert (
        e2e_client.post(
            f"/reports/{report['id']}/alert",
            headers={"Authorization": f"Bearer {obs2_tok}"},
        ).status_code
        == 409
    )
    assert (
        e2e_client.post(
            f"/reports/{report['id']}/confirm",
            headers={"Authorization": f"Bearer {voter_tok}"},
        ).status_code
        == 403
    )
    assert (
        e2e_client.post(
            f"/reports/{report['id']}/confirm",
            headers={"Authorization": f"Bearer {obs1_tok}"},
        ).status_code
        == 403
    )
    assert (
        e2e_client.post(
            f"/reports/{report['id']}/confirm",
            headers={"Authorization": f"Bearer {obs2_tok}"},
        ).status_code
        == 200
    )

    # 7. Notice check returns unverified when no match, matched + source_url when matched
    unver = e2e_client.post(
        f"/reports/{report['id']}/notice-check",
        headers={"Authorization": f"Bearer {obs2_tok}"},
        json={"text_override": "Generator ran out of fuel."},
    )
    assert unver.status_code == 200
    assert unver.json()["result"] == "unverified"

    matched = e2e_client.post(
        f"/reports/{report['id']}/notice-check",
        headers={"Authorization": f"Bearer {obs2_tok}"},
    )
    assert matched.status_code == 200
    assert matched.json()["result"] == "matched"
    assert matched.json()["source_url"].startswith("https://www.inecnigeria.org/")

    # 8. Alert created in calm Pidgin -> public GET /alerts with no login & no reporter name
    alert_res = e2e_client.post(
        f"/reports/{report['id']}/alert",
        headers={"Authorization": f"Bearer {obs2_tok}"},
    )
    assert alert_res.status_code == 201

    pub = e2e_client.get("/alerts")
    assert pub.status_code == 200
    assert pub.json()["lang"] == "pcm"
    assert "Abeg, for Wuse II Primary School" in pub.json()["items"][0]["text"]
    assert "e2e.obs1@pollsentry.ng" not in pub.text
    assert "reporter_id" not in pub.json()["items"][0]

    # 9. Admin evidence pack passes audit integrity
    pack = e2e_client.get(
        f"/reports/{report['id']}/evidence-pack",
        headers={"Authorization": f"Bearer {admin_tok}"},
    )
    assert pack.status_code == 200
    assert pack.json()["audit_chain_integrity"]["status"] == "VALID"

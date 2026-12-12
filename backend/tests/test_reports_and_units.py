import hashlib
import io
from collections.abc import Generator
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from PIL import Image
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
def step5_env(tmp_path: Path) -> Generator[dict[str, object], None, None]:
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
        yield {"client": client, "storage": storage}

    app.dependency_overrides.clear()


def test_polling_units_search_and_gps_nearest(step5_env: dict[str, object]) -> None:
    client: TestClient = step5_env["client"]  # type: ignore[assignment]

    # All 10 seeded Abuja/FCT units
    res = client.get("/polling-units")
    assert res.status_code == 200
    assert res.json()["total"] == 10

    # Search-as-you-type
    kubwa = client.get("/polling-units", params={"q": "Kubwa"})
    assert kubwa.status_code == 200
    assert kubwa.json()["total"] == 1
    assert kubwa.json()["items"][0]["code"] == "FCT/BWR/01/002"

    # GPS nearest-first (Wuse II coords -> FCT/AMAC/01/001 first)
    nearest = client.get(
        "/polling-units", params={"lat": 9.0765, "lng": 7.4754, "limit": 3}
    )
    assert nearest.status_code == 200
    data = nearest.json()
    assert len(data["items"]) == 3
    assert data["items"][0]["code"] == "FCT/AMAC/01/001"
    assert data["items"][0]["distance_km"] == 0.0

    # Unpaired lat without lng -> 422
    bad = client.get("/polling-units", params={"lat": 9.0765})
    assert bad.status_code == 422
    assert bad.json()["code"] == "VALIDATION_ERROR"


def test_create_list_and_get_report_with_photo_sha256(
    step5_env: dict[str, object],
) -> None:
    client: TestClient = step5_env["client"]  # type: ignore[assignment]

    # Unauthenticated POST /reports rejected
    unauth = client.post(
        "/reports",
        data={
            "polling_unit_name": "Wuse II Primary School",
            "polling_unit_code": "FCT/AMAC/01/001",
            "latitude": "9.0765",
            "longitude": "7.4754",
            "what_happened": "BVAS machine failed to boot.",
            "category": "late_start",
            "severity": "medium",
        },
    )
    assert unauth.status_code == 401
    assert unauth.json()["code"] == "UNAUTHORIZED"

    # Sign up as voter
    signup = client.post(
        "/auth/signup",
        json={
            "email": "voter.step5@pollsentry.ng",
            "password": "Password123!",
            "role": "voter",
        },
    )
    assert signup.status_code == 201
    token = signup.json()["access_token"]

    buf = io.BytesIO()
    Image.new("RGB", (320, 240), (235, 242, 245)).save(buf, format="JPEG")
    photo_bytes = buf.getvalue()
    expected_sha256 = hashlib.sha256(photo_bytes).hexdigest()

    created = client.post(
        "/reports",
        headers={"Authorization": f"Bearer {token}"},
        data={
            "polling_unit_name": "Wuse II Primary School",
            "polling_unit_code": "FCT/AMAC/01/001",
            "latitude": "9.0765",
            "longitude": "7.4754",
            "what_happened": "Presiding officer arrived late with incomplete materials.",
            "category": "late_start",
            "severity": "high",
        },
        files={"photo": ("scene.jpg", photo_bytes, "image/jpeg")},
    )
    assert created.status_code == 201
    body = created.json()
    report = body["report"]
    assert report["status"] == "reported"
    assert report["photo_sha256"] == expected_sha256
    assert report["lga"] == "AMAC"
    assert body["pin"] == {
        "latitude": 9.0765,
        "longitude": 7.4754,
        "status": "reported",
        "severity": "high",
    }

    # Appears on GET /reports and hides email/phone/name
    listed = client.get("/reports", params={"status": "reported", "lga": "AMAC"})
    assert listed.status_code == 200
    assert listed.json()["total"] == 1
    assert listed.json()["items"][0]["id"] == report["id"]
    assert "voter.step5@pollsentry.ng" not in listed.text

    # GET /reports/{id} returns media + hash-chained audit_log
    detail = client.get(f"/reports/{report['id']}")
    assert detail.status_code == 200
    d = detail.json()
    assert len(d["media"]) == 1
    assert d["media"][0]["sha256"] == expected_sha256
    assert len(d["audit_log"]) == 1
    assert d["audit_log"][0]["action"] == "REPORT_CREATED"
    assert d["audit_log"][0]["previous_hash"] == "GENESIS"

    # Unknown report returns 404
    missing = client.get(f"/reports/{uuid4()}")
    assert missing.status_code == 404
    assert missing.json()["code"] == "REPORT_NOT_FOUND"

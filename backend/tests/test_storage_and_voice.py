import asyncio
from collections.abc import Generator
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel

from app.api.deps import get_db
from app.core.auth import get_supabase_client
from app.db.seed import seed_database
from app.main import app
from app.services.storage import PRIVATE_BUCKETS, StorageService, get_storage_service
from tests.test_auth import FakeSupabaseClient


@pytest.fixture()
def step8_env(tmp_path: Path) -> Generator[dict[str, object], None, None]:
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


def test_voice_upload_playback_and_private_buckets(step8_env: dict[str, object]) -> None:
    client: TestClient = step8_env["client"]  # type: ignore[assignment]
    storage: StorageService = step8_env["storage"]  # type: ignore[assignment]

    token = client.post(
        "/auth/signup",
        json={
            "email": "voter.voice@pollsentry.ng",
            "password": "Password123!",
            "role": "voter",
        },
    ).json()["access_token"]

    # Minimal valid RIFF/WAV header bytes for voice playback test
    wav_bytes = b"RIFF\x24\x00\x00\x00WAVEfmt \x10\x00\x00\x00\x01\x00\x01\x00"

    res = client.post(
        "/reports",
        headers={"Authorization": f"Bearer {token}"},
        data={
            "polling_unit_name": "Utako Motor Park Junction",
            "polling_unit_code": "FCT/AMAC/07/015",
            "latitude": "9.0672",
            "longitude": "7.4417",
            "what_happened": "Voter recorded Pidgin audio explaining late materials.",
            "category": "late_start",
            "severity": "medium",
        },
        files={"voice": ("note.wav", wav_bytes, "audio/wav")},
    )
    assert res.status_code == 201
    report = res.json()["report"]
    voice_url = report["voice_url"]
    assert voice_url.startswith(f"/media/voice/{report['id']}/")

    # Play back the voice file from the returned URL
    playback = client.get(voice_url)
    assert playback.status_code == 200
    assert playback.headers["content-type"].startswith("audio/")
    assert playback.content == wav_bytes

    # Invalid MIME type rejected cleanly
    bad_upload = client.post(
        "/reports",
        headers={"Authorization": f"Bearer {token}"},
        data={
            "polling_unit_name": "Utako Motor Park Junction",
            "polling_unit_code": "FCT/AMAC/07/015",
            "latitude": "9.0672",
            "longitude": "7.4417",
            "what_happened": "Bad executable uploaded as voice.",
            "category": "other",
            "severity": "low",
        },
        files={"voice": ("evil.exe", b"MZ-bytes", "application/x-msdownload")},
    )
    assert bad_upload.status_code == 422
    assert bad_upload.json()["code"] == "VALIDATION_ERROR"

    # Unknown bucket / missing file -> 404
    assert client.get(f"/media/unknown/{report['id']}/x.wav").status_code == 404

    # Verify ensure_private_buckets creates all 3 private buckets (photos, videos, voice)
    created_buckets: list[tuple[str, dict[str, bool]]] = []

    class _FakeStorageApi:
        async def list_buckets(self) -> list[object]:
            return []

        async def create_bucket(self, name: str, options: dict[str, bool]) -> None:
            created_buckets.append((name, options))

    created = asyncio.run(
        storage.ensure_private_buckets(SimpleNamespace(storage=_FakeStorageApi()))
    )
    assert tuple(created) == PRIVATE_BUCKETS
    assert all(opts == {"public": False} for _, opts in created_buckets)


def test_supabase_storage_buckets_sql_migration() -> None:
    sql_path = (
        Path(__file__).resolve().parents[1]
        / "supabase"
        / "migrations"
        / "0002_storage_buckets.sql"
    )
    sql = sql_path.read_text(encoding="utf-8")
    for bucket in ("photos", "videos", "voice"):
        assert f"'{bucket}'" in sql
    assert "false" in sql.lower()

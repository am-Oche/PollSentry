import io
from collections.abc import Generator
from pathlib import Path

import cv2
import numpy as np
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
from app.services import photo_processing
from app.services.audit import verify_audit_chain
from app.services.storage import StorageService, get_storage_service
from tests.test_auth import FakeSupabaseClient


@pytest.fixture()
def step15_env(tmp_path: Path) -> Generator[dict[str, object], None, None]:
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
        yield {"client": client, "engine": engine, "storage": storage}

    app.dependency_overrides.clear()


def _signup(client: TestClient, email: str, role: str) -> str:
    res = client.post(
        "/auth/signup",
        json={"email": email, "password": "Password123!", "role": role},
    )
    assert res.status_code == 201
    return str(res.json()["access_token"])


def _make_synthetic_face_jpeg(*, with_gps_exif: bool = False) -> bytes:
    """Create a small synthetic image whose shaded features trigger OpenCV Haar face detection."""
    gray = np.full((240, 240), 195, dtype=np.uint8)
    cv2.ellipse(gray, (120, 120), (65, 85), 0, 0, 360, 175, -1)
    gray[82:108, 72:112] = 105
    gray[82:108, 128:168] = 105
    cv2.circle(gray, (92, 95), 9, 45, -1)
    cv2.circle(gray, (148, 95), 9, 45, -1)
    cv2.rectangle(gray, (112, 85), (128, 140), 210, -1)
    gray[152:168, 95:145] = 115
    gray = cv2.GaussianBlur(gray, (5, 5), 1.5)
    rgb = cv2.cvtColor(gray, cv2.COLOR_GRAY2RGB)
    img = Image.fromarray(rgb, mode="RGB")

    buf = io.BytesIO()
    if with_gps_exif:
        exif = Image.Exif()
        exif[0x010F] = "TestPhone"
        # Embed real GPS IFD tag (0x8825)
        exif[0x8825] = {
            1: "N",
            2: (9.0, 4.0, 35.0),
            3: "E",
            4: (7.0, 28.0, 31.0),
        }
        img.save(buf, format="JPEG", quality=95, exif=exif.tobytes())
    else:
        img.save(buf, format="JPEG", quality=95)
    return buf.getvalue()


def _make_blank_no_face_jpeg() -> bytes:
    img = Image.new("RGB", (320, 240), (235, 242, 245))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=85)
    return buf.getvalue()


def _make_large_6mb_photo() -> bytes:
    """Create a >6 MB JPEG photo (2600x1950 textured RGB) to verify shrink + size reduction."""
    rng = np.random.default_rng(42)
    arr = rng.integers(0, 256, size=(1950, 2600, 3), dtype=np.uint8)
    img = Image.fromarray(arr, mode="RGB")
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=100, subsampling=0)
    raw = buf.getvalue()
    assert len(raw) >= 5_500_000
    return raw


def _submit_report(client: TestClient, token: str, photo_bytes: bytes) -> dict[str, object]:
    res = client.post(
        "/reports",
        headers={"Authorization": f"Bearer {token}"},
        data={
            "polling_unit_name": "Wuse II Primary School",
            "polling_unit_code": "FCT/AMAC/01/001",
            "latitude": "9.0765",
            "longitude": "7.4754",
            "what_happened": "Disruption outside polling booth gate.",
            "category": "violence_intimidation",
            "severity": "high",
        },
        files={"photo": ("evidence.jpg", photo_bytes, "image/jpeg")},
    )
    assert res.status_code == 201
    return dict(res.json()["report"])


def test_exif_gps_stripped_from_stored_blurred_photo(step15_env: dict[str, object]) -> None:
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter15a@pollsentry.ng", "voter")

    raw_with_gps = _make_synthetic_face_jpeg(with_gps_exif=True)
    with Image.open(io.BytesIO(raw_with_gps)) as orig_img:
        assert 0x8825 in orig_img.getexif()

    rep = _submit_report(client, voter, raw_with_gps)
    assert rep["photo_exif_stripped"] is True
    blurred_url = str(rep["photo_blurred_url"])

    blurred_resp = client.get(blurred_url)
    assert blurred_resp.status_code == 200
    with Image.open(io.BytesIO(blurred_resp.content)) as stripped_img:
        exif_after = stripped_img.getexif()
        assert 0x8825 not in exif_after
        assert len(exif_after) == 0


def test_large_photo_shrunk_to_max_1280px_and_target_size(
    step15_env: dict[str, object],
) -> None:
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter15b@pollsentry.ng", "voter")

    big_bytes = _make_large_6mb_photo()
    rep = _submit_report(client, voter, big_bytes)

    assert int(rep["photo_size_kb_before"]) >= 5000  # type: ignore[arg-type]
    assert int(rep["photo_size_kb_after"]) <= 350  # type: ignore[arg-type]

    blurred_resp = client.get(str(rep["photo_blurred_url"]))
    assert blurred_resp.status_code == 200
    assert len(blurred_resp.content) <= 350 * 1024
    with Image.open(io.BytesIO(blurred_resp.content)) as shrunk:
        assert max(shrunk.size) <= 1280


def test_unprocessable_photo_original_hidden_from_public(
    step15_env: dict[str, object],
) -> None:
    """A photo that cannot be blurred must never be exposed to voters or the public."""
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter15heic@pollsentry.ng", "voter")
    observer = _signup(client, "obs15heic@pollsentry.ng", "observer")
    rep = _submit_report(client, voter, b"not-decodable-like-heic")
    rep_id = str(rep["id"])
    assert rep["photo_blurred_url"] is None

    original_path = f"/media/photos/{rep_id}/photo-"
    for headers in ({}, {"Authorization": f"Bearer {voter}"}):
        detail = client.get(f"/reports/{rep_id}", headers=headers)
        assert detail.status_code == 200
        assert original_path not in detail.text
        assert detail.json()["media"] == []
        assert detail.json()["report"]["photo_sha256"]

    obs_detail = client.get(
        f"/reports/{rep_id}", headers={"Authorization": f"Bearer {observer}"}
    ).json()
    assert obs_detail["media"][0]["playback_url"].startswith(original_path)


def test_face_blur_public_vs_observer_original_and_unblur_flow(
    step15_env: dict[str, object],
) -> None:
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    engine = step15_env["engine"]
    voter = _signup(client, "voter15c@pollsentry.ng", "voter")
    obs1 = _signup(client, "obs15c1@pollsentry.ng", "observer")
    obs_other = _signup(client, "obs15c2@pollsentry.ng", "observer")

    face_bytes = _make_synthetic_face_jpeg(with_gps_exif=True)
    rep_voter = _submit_report(client, voter, face_bytes)
    rep_id = str(rep_voter["id"])

    # 3. Faces detected and blurred; original != blurred
    assert int(rep_voter["faces_blurred_count"]) >= 1  # type: ignore[arg-type]
    blurred_url = str(rep_voter["photo_blurred_url"])
    assert blurred_url.startswith(f"/media/photos/{rep_id}/blurred-")

    # 6. Voter / public DO NOT see original URL; Observer DOES see original URL
    assert rep_voter["photo_original_url"] is None
    assert rep_voter["photo_url"] == blurred_url

    anon_detail = client.get(f"/reports/{rep_id}")
    assert anon_detail.status_code == 200
    assert anon_detail.json()["report"]["photo_original_url"] is None
    assert anon_detail.json()["report"]["photo_url"] == blurred_url
    assert f"/media/photos/{rep_id}/photo-" not in anon_detail.text

    voter_list = client.get("/reports", headers={"Authorization": f"Bearer {voter}"})
    assert voter_list.status_code == 200
    assert voter_list.json()["items"][0]["photo_original_url"] is None
    assert f"/media/photos/{rep_id}/photo-" not in voter_list.text

    obs_detail = client.get(f"/reports/{rep_id}", headers={"Authorization": f"Bearer {obs1}"})
    assert obs_detail.status_code == 200
    original_url = str(obs_detail.json()["report"]["photo_original_url"])
    assert original_url.startswith(f"/media/photos/{rep_id}/photo-")
    assert obs_detail.json()["report"]["photo_url"] == original_url
    assert original_url != blurred_url

    orig_bytes = client.get(original_url).content
    blur_bytes = client.get(blurred_url).content
    assert orig_bytes != blur_bytes

    # 7. Unblur before confirm -> 409
    pre_unblur = client.post(
        f"/reports/{rep_id}/unblur-suspect",
        headers={"Authorization": f"Bearer {obs1}"},
        json={"face_index": 0, "reason": "Suspect carrying ballot box."},
    )
    assert pre_unblur.status_code == 409

    # Observer 1 confirms & runs notice check + publishes alert
    assert (
        client.post(
            f"/reports/{rep_id}/confirm",
            headers={"Authorization": f"Bearer {obs1}"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/reports/{rep_id}/notice-check",
            headers={"Authorization": f"Bearer {obs1}"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/reports/{rep_id}/alert",
            headers={"Authorization": f"Bearer {obs1}"},
        ).status_code
        == 201
    )

    # 5. Public alert uses the blurred URL, never the original URL
    public_alerts = client.get("/alerts?lang=pcm")
    assert public_alerts.status_code == 200
    alert_item = public_alerts.json()["items"][0]
    assert alert_item["photo_url"] == blurred_url
    assert original_url not in public_alerts.text

    # 8. Unblur by observer who did NOT confirm -> 403
    wrong_obs = client.post(
        f"/reports/{rep_id}/unblur-suspect",
        headers={"Authorization": f"Bearer {obs_other}"},
        json={"face_index": 0, "reason": "Wrong observer trying to unblur."},
    )
    assert wrong_obs.status_code == 403

    # 9. Confirming observer unblurs alleged suspect once; second attempt -> 409
    unblur_ok = client.post(
        f"/reports/{rep_id}/unblur-suspect",
        headers={"Authorization": f"Bearer {obs1}"},
        json={"face_index": 0, "reason": "Alleged suspect interfering with queue."},
    )
    assert unblur_ok.status_code == 200
    ub_body = unblur_ok.json()
    assert ub_body["suspect_label"] == "alleged"
    assert ub_body["unblurred_face_index"] == 0

    second_unblur = client.post(
        f"/reports/{rep_id}/unblur-suspect",
        headers={"Authorization": f"Bearer {obs1}"},
        json={"face_index": 0, "reason": "Second attempt should fail."},
    )
    assert second_unblur.status_code == 409

    # Public alert now labels suspect "alleged" and STILL never exposes original raw URL
    alerts_after = client.get("/alerts?lang=pcm")
    assert alerts_after.status_code == 200
    assert alerts_after.json()["items"][0]["suspect_label"] == "alleged"
    assert original_url not in alerts_after.text

    # Audit log records SUSPECT_UNBLURRED and hash chain remains VALID
    final_detail = client.get(f"/reports/{rep_id}", headers={"Authorization": f"Bearer {obs1}"}).json()
    assert final_detail["audit_log"][-1]["action"] == "SUSPECT_UNBLURRED"
    with Session(engine) as session:  # type: ignore[arg-type]
        assert verify_audit_chain(session).status == "VALID"


def test_no_face_photo_and_face_detection_failure_do_not_crash(
    step15_env: dict[str, object],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter15d@pollsentry.ng", "voter")

    # 4. Photo with no face -> faces_blurred_count == 0, report still succeeds
    no_face_bytes = _make_blank_no_face_jpeg()
    rep_no_face = _submit_report(client, voter, no_face_bytes)
    assert rep_no_face["faces_blurred_count"] == 0
    assert rep_no_face["photo_exif_stripped"] is True
    assert rep_no_face["photo_blurred_url"] is not None

    # 10. Face detection raises unexpected error -> fail-soft, report still succeeds
    def _boom(_rgb: object) -> list[tuple[int, int, int, int]]:
        raise RuntimeError("Simulated OpenCV failure")

    monkeypatch.setattr(photo_processing, "detect_faces", _boom)
    face_bytes = _make_synthetic_face_jpeg(with_gps_exif=True)
    rep_fail = _submit_report(client, voter, face_bytes)
    assert rep_fail["faces_blurred_count"] == 0
    # Faces could not be checked: the public gets no photo, never an unblurred one
    assert rep_fail["photo_url"] is None
    assert rep_fail["photo_blurred_url"] is None

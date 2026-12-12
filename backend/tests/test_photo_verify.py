import asyncio
import hashlib
from uuid import UUID, uuid4

from fastapi.testclient import TestClient
from sqlmodel import Session

from app.core.auth import get_supabase_client
from app.main import app
from app.models.tables import Report
from tests.test_step15_face_blur_gps import (
    _make_blank_no_face_jpeg,
    _make_synthetic_face_jpeg,
    _signup,
    _submit_report,
    step15_env,  # noqa: F401
)

EXPECTED_KEYS = {
    "report_id",
    "photo_sha256",
    "blur_status",
    "faces_blurred_count",
    "gps_stripped",
    "public_can_see_photo",
    "uploaded_at",
    "polling_unit_name",
    "polling_unit_code",
    "category",
    "is_demo",
}


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_photo_verify_roles_fields_and_no_identity(
    step15_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter.verify@pollsentry.ng", "voter")
    observer = _signup(client, "obs.verify@pollsentry.ng", "observer")
    photo = _make_synthetic_face_jpeg(with_gps_exif=True)
    rep = _submit_report(client, voter, photo)
    url = f"/reports/{rep['id']}/photo-verify"

    # Public and voters (even the reporter) are refused by the backend
    assert client.get(url).status_code == 401
    refused = client.get(url, headers=_auth(voter))
    assert refused.status_code == 403
    assert refused.json()["code"] == "ROLE_NOT_ALLOWED"

    # Admins cannot self-register, so seed one in the fake Supabase Auth
    fake_sb = asyncio.run(app.dependency_overrides[get_supabase_client]())
    creds = {"email": "admin.verify@pollsentry.ng", "password": "AdminPassword123!"}
    asyncio.run(
        fake_sb.auth.admin.create_user({**creds, "app_metadata": {"role": "admin"}})
    )
    admin = client.post("/auth/login", json=creds).json()["access_token"]
    for token in (observer, admin):
        res = client.get(url, headers=_auth(token))
        assert res.status_code == 200
        body = res.json()
        assert set(body) == EXPECTED_KEYS
        assert body["photo_sha256"] == hashlib.sha256(photo).hexdigest()
        assert body["blur_status"] == "faces_blurred"
        assert body["faces_blurred_count"] >= 1
        assert body["gps_stripped"] is True
        assert body["public_can_see_photo"] is True
        assert body["polling_unit_code"] == rep["polling_unit_code"]
        assert body["category"] == rep["category"]
        assert body["uploaded_at"]
        # No photo link and no reporter/observer identity
        assert "/media/" not in res.text
        assert "@pollsentry.ng" not in res.text
        assert str(rep["reporter_id"]) not in res.text


def test_photo_verify_blur_states_and_missing_photo(
    step15_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter.states@pollsentry.ng", "voter")
    headers = _auth(_signup(client, "obs.states@pollsentry.ng", "observer"))

    plain = _submit_report(client, voter, _make_blank_no_face_jpeg())
    body = client.get(f"/reports/{plain['id']}/photo-verify", headers=headers).json()
    assert body["blur_status"] == "no_face_blurred"
    assert body["public_can_see_photo"] is True

    broken = _submit_report(client, voter, b"not-decodable-like-heic")
    body = client.get(f"/reports/{broken['id']}/photo-verify", headers=headers).json()
    assert body["blur_status"] == "not_processed"
    assert body["gps_stripped"] is False
    assert body["public_can_see_photo"] is False
    assert client.get(f"/reports/{broken['id']}").json()["report"]["photo_url"] is None

    face = _submit_report(client, voter, _make_synthetic_face_jpeg())
    with Session(step15_env["engine"]) as session:  # type: ignore[arg-type]
        row = session.get(Report, UUID(str(face["id"])))
        assert row is not None
        row.unblurred_face_index = 0
        session.add(row)
        row_no_photo = session.get(Report, UUID(str(plain["id"])))
        assert row_no_photo is not None
        row_no_photo.photo_sha256 = None
        session.add(row_no_photo)
        session.commit()
    body = client.get(f"/reports/{face['id']}/photo-verify", headers=headers).json()
    assert body["blur_status"] == "one_face_unblurred"

    no_photo = client.get(f"/reports/{plain['id']}/photo-verify", headers=headers)
    assert no_photo.status_code == 404
    assert no_photo.json()["code"] == "NO_PHOTO"
    missing = client.get(f"/reports/{uuid4()}/photo-verify", headers=headers)
    assert missing.status_code == 404


def test_demo_photo_verify_isolated_hides_original_and_resets(
    step15_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter.iso@pollsentry.ng", "voter")
    headers = _auth(_signup(client, "obs.iso@pollsentry.ng", "observer"))
    photo = _make_synthetic_face_jpeg()
    real_id = _submit_report(client, voter, photo)["id"]

    created = client.post(
        "/demo/reports",
        data={
            "polling_unit_name": "Bwari Town Hall",
            "polling_unit_code": "FCT/BWR/02/006",
            "latitude": "9.2845",
            "longitude": "7.3792",
            "what_happened": "Demo photo of late materials.",
            "category": "late_start",
            "severity": "high",
        },
        files={"photo": ("p.jpg", photo, "image/jpeg")},
    )
    assert created.status_code == 201
    demo_id = created.json()["report"]["id"]

    body = client.get(f"/demo/reports/{demo_id}/photo-verify").json()
    assert body["is_demo"] is True
    assert body["photo_sha256"] == hashlib.sha256(photo).hexdigest()

    # Demo and real never mix
    assert client.get(f"/demo/reports/{real_id}/photo-verify").status_code == 404
    crossed = client.get(f"/reports/{demo_id}/photo-verify", headers=headers)
    assert crossed.status_code == 404

    # Demo routes need no login, so they must never link to an original photo
    for path in (f"/demo/reports/{demo_id}", "/demo/reports", "/demo/incidents"):
        text = client.get(path).text
        assert f"/media/photos/{demo_id}/blurred-" in text
        assert f"/media/photos/{demo_id}/photo-" not in text

    assert client.post("/demo/reset").status_code == 200
    assert client.get(f"/demo/reports/{demo_id}/photo-verify").status_code == 404
    real = client.get(f"/reports/{real_id}/photo-verify", headers=headers)
    assert real.status_code == 200

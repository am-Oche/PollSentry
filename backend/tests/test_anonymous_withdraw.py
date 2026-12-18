import re
from datetime import datetime
from pathlib import Path
from typing import Any, get_args
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.models.tables import AuditLog, Report
from app.schemas.reports import AuditAction, ReportStatus
from app.services.audit import compute_audit_hash, verify_audit_chain
from tests.test_step14_second_review import _login_admin, step14_env  # noqa: F401
from tests.test_step15_face_blur_gps import _make_blank_no_face_jpeg, _signup

FORM = {
    "polling_unit_name": "Wuse II Primary School",
    "polling_unit_code": "FCT/AMAC/01/001",
    "latitude": "9.0765",
    "longitude": "7.4754",
    "what_happened": "Somebody dey share money for gate.",
    "category": "vote_buying",
    "severity": "high",
}


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _create(
    client: TestClient,
    token: str,
    *,
    anonymous: bool = True,
    files: dict[str, Any] | None = None,
) -> Any:
    res = client.post(
        "/reports",
        headers=_auth(token),
        data={**FORM, "is_anonymous": str(anonymous).lower()},
        files=files,
    )
    assert res.status_code == 201, res.text
    return res.json()


def _me(client: TestClient, token: str) -> str:
    return str(client.get("/auth/me", headers=_auth(token)).json()["id"])


def _withdraw(client: TestClient, code: str, prefix: str = "") -> Any:
    return client.post(f"{prefix}/reports/withdraw", json={"code": code})


def test_anonymous_reporter_hidden_from_everyone(
    step14_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step14_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter.anon@pollsentry.ng", "voter")
    other = _signup(client, "voter.other@pollsentry.ng", "voter")
    observer = _signup(client, "obs.anon@pollsentry.ng", "observer")
    admin = _login_admin(client)
    voter_id = _me(client, voter)
    created = _create(
        client,
        voter,
        files={
            "photo": ("me.jpg", _make_blank_no_face_jpeg(), "image/jpeg"),
            "voice": ("me.webm", b"voice-bytes", "audio/webm"),
            "video": ("me.mp4", b"video-bytes", "video/mp4"),
        },
    )
    rep = created["report"]
    base = f"/reports/{rep['id']}"
    # The reporter tapping "I saw it too" must not give them away either
    assert client.post(f"{base}/witness", headers=_auth(voter)).status_code == 200

    paths = [base, "/reports", "/incidents"]
    for viewer in ({}, _auth(other), _auth(observer), _auth(admin)):
        for path in paths:
            res = client.get(path, headers=viewer)
            assert res.status_code == 200
            assert voter_id not in res.text
            assert "voter.anon@" not in res.text
            assert created["withdraw_code"] not in res.text
            assert "withdraw_code" not in res.text
    for path in (f"{base}/evidence-pack", "/admin/reports"):
        res = client.get(path, headers=_auth(admin))
        assert res.status_code == 200
        assert voter_id not in res.text

    # Voice and video can identify a person: public no, observers yes
    for viewer in ({}, _auth(other)):
        detail = client.get(base, headers=viewer).json()
        assert detail["report"]["is_anonymous"] is True
        assert detail["report"]["voice_url"] is None
        assert detail["report"]["video_url"] is None
        assert [m["file_type"] for m in detail["media"]] == ["photo"]
        # Unconfirmed: not in the public incident feed at all
        assert client.get("/incidents", headers=viewer).json()["total"] == 0
    detail = client.get(base, headers=_auth(observer)).json()
    assert detail["report"]["voice_url"] and len(detail["media"]) == 3

    # The reporter still follows their own report
    own = client.get(f"{base}/status", headers=_auth(voter))
    assert own.status_code == 200


def test_public_audit_hash_cannot_be_tested_against_known_users(
    step14_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step14_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter.hash@pollsentry.ng", "voter")
    voter_id = UUID(_me(client, voter))

    def guessed(anonymous: bool) -> bool:
        rep = _create(client, voter, anonymous=anonymous)["report"]
        row = client.get(f"/reports/{rep['id']}").json()["audit_log"][0]
        guess = compute_audit_hash(
            action=row["action"],
            actor_id=voter_id,
            report_id=UUID(rep["id"]),
            created_at=datetime.fromisoformat(row["created_at"]),
            event_data="no-photo",
            previous_hash=row["previous_hash"],
        )
        return bool(guess == row["hash"])

    assert guessed(anonymous=False) is True
    assert guessed(anonymous=True) is False


def test_anonymous_report_still_needs_a_different_observer(
    step14_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step14_env["client"]  # type: ignore[assignment]
    reporter = _signup(client, "obs.self@pollsentry.ng", "observer")
    different = _signup(client, "obs.diff@pollsentry.ng", "observer")
    base = f"/reports/{_create(client, reporter)['report']['id']}"

    own = client.post(f"{base}/confirm", headers=_auth(reporter), json={})
    assert own.status_code == 403
    assert own.json()["code"] == "SELF_CONFIRMATION_FORBIDDEN"
    assert client.post(f"{base}/confirm", headers=_auth(different), json={}).status_code == 200


def test_withdraw_before_confirmation_hides_report(
    step14_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step14_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter.wd@pollsentry.ng", "voter")
    observer = _signup(client, "obs.wd@pollsentry.ng", "observer")
    admin = _login_admin(client)
    created = _create(
        client,
        voter,
        files={"photo": ("a.jpg", _make_blank_no_face_jpeg(), "image/jpeg")},
    )
    code, rep = created["withdraw_code"], created["report"]
    assert re.fullmatch(r"([A-HJ-KM-NP-Z2-9]{4}-){3}[A-HJ-KM-NP-Z2-9]{4}", code)
    with Session(step14_env["engine"]) as session:  # type: ignore[arg-type]
        stored = session.get(Report, UUID(rep["id"]))
        assert stored and code not in str(stored.withdraw_code_hash)

    wrong = _withdraw(client, "AAAA-AAAA-AAAA-AAAA")
    assert wrong.status_code == 422
    assert wrong.json()["code"] == "WITHDRAW_CODE_INVALID"
    assert client.get(rep["photo_url"]).status_code == 200

    # No login needed; lower case and missing dashes are fine
    done = _withdraw(client, code.lower().replace("-", " "))
    assert done.status_code == 200
    assert done.json()["status"] == "withdrawn"

    base = f"/reports/{rep['id']}"
    for viewer in ({}, _auth(voter), _auth(observer), _auth(admin)):
        assert client.get(base, headers=viewer).status_code == 404
        assert client.get("/reports", headers=viewer).json()["total"] == 0
        assert client.get("/incidents", headers=viewer).json()["total"] == 0
    assert client.get("/admin/reports", headers=_auth(admin)).json()["total"] == 0
    assert client.get(rep["photo_url"]).status_code == 404
    for action in ("confirm", "notice-check", "alert"):
        res = client.post(f"{base}/{action}", headers=_auth(observer), json={})
        assert res.status_code == 404, action

    # Only the reporter sees the new status; the change is on the audit chain
    status = client.get(f"{base}/status", headers=_auth(voter)).json()
    assert status["status"] == "withdrawn"
    assert client.get(f"{base}/status", headers=_auth(observer)).status_code == 403
    assert _withdraw(client, code).json()["code"] == "ALREADY_WITHDRAWN"
    with Session(step14_env["engine"]) as session:  # type: ignore[arg-type]
        actions = [a.action for a in session.exec(select(AuditLog)).all()]
        assert actions.count("REPORT_WITHDRAWN") == 1
        assert verify_audit_chain(session).status == "VALID"


def test_cannot_withdraw_after_confirm_or_alert(
    step14_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step14_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter.late@pollsentry.ng", "voter")
    observer = _signup(client, "obs.late@pollsentry.ng", "observer")
    created = _create(client, voter)
    code, base = created["withdraw_code"], f"/reports/{created['report']['id']}"

    client.post(f"{base}/confirm", headers=_auth(observer), json={})
    res = _withdraw(client, code)
    assert (res.status_code, res.json()["code"]) == (409, "WITHDRAW_AFTER_CONFIRM")

    client.post(f"{base}/notice-check", headers=_auth(observer), json={})
    assert client.post(f"{base}/alert", headers=_auth(observer), json={}).status_code == 201
    res = _withdraw(client, code)
    assert (res.status_code, res.json()["code"]) == (409, "WITHDRAW_AFTER_ALERT")
    assert "All-Clear" in res.json()["message"]
    assert client.get(base).json()["report"]["status"] == "alerted"
    assert client.get("/alerts").json()["total"] == 1

    # A confirmed report sent back by a rejection still counts as confirmed
    created = _create(client, voter)
    base = f"/reports/{created['report']['id']}"
    client.post(f"{base}/confirm", headers=_auth(observer), json={})
    client.post(f"{base}/reject", headers=_auth(observer), json={"reason": "mistake"})
    res = _withdraw(client, created["withdraw_code"])
    assert res.json()["code"] == "WITHDRAW_AFTER_CONFIRM"


def test_demo_anonymous_withdraw_isolated_and_reset(
    step14_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step14_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter.real@pollsentry.ng", "voter")
    real = _create(client, voter)

    def demo_create() -> Any:
        res = client.post("/demo/reports", data={**FORM, "is_anonymous": "true"})
        assert res.status_code == 201
        return res.json()

    demo = demo_create()
    assert demo["report"]["reporter_id"] is None
    # Codes never cross between demo and real
    assert _withdraw(client, demo["withdraw_code"]).status_code == 422
    assert _withdraw(client, real["withdraw_code"], "/demo").status_code == 422
    assert _withdraw(client, demo["withdraw_code"], "/demo").status_code == 200
    path = f"/demo/reports/{demo['report']['id']}"
    assert client.get(path).status_code == 404
    assert client.get(f"{path}/status").json()["status"] == "withdrawn"

    second = demo_create()
    assert client.post("/demo/reset").status_code == 200
    assert client.get(f"{path}/status").status_code == 404
    assert _withdraw(client, second["withdraw_code"], "/demo").status_code == 422
    assert client.get("/demo/reports").json()["total"] == 4
    assert client.get(f"/reports/{real['report']['id']}").status_code == 200


@pytest.mark.parametrize(
    ("constraint", "allowed"),
    [
        ("reports_status_check", {*get_args(ReportStatus), "withdrawn"}),
        ("audit_log_action_check", set(get_args(AuditAction))),
    ],
)
def test_supabase_constraints_allow_every_value_the_backend_writes(
    constraint: str, allowed: set[str]
) -> None:
    migrations = Path(__file__).resolve().parents[1] / "supabase" / "migrations"
    sql = "\n".join(p.read_text(encoding="utf-8") for p in sorted(migrations.glob("*.sql")))
    latest = sql.rsplit(f"add constraint {constraint} check (", 1)[1].split(");", 1)[0]
    assert set(re.findall(r"'(\w+)'", latest)) == allowed

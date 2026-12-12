from uuid import UUID

from fastapi.testclient import TestClient
from sqlmodel import Session

from app.models.tables import Report
from tests.test_step15_face_blur_gps import (
    _make_blank_no_face_jpeg,
    _signup,
    _submit_report,
    step15_env,  # noqa: F401
)

NOTE = "Confirmed by Observer Ada at the school gate"


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_public_never_sees_observer_ids_or_notes(
    step15_env: dict[str, object],  # noqa: F811
) -> None:
    """Full flow where the reporter is an observer, so every id belongs to an observer."""
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter.priv@pollsentry.ng", "voter")
    reporter = _signup(client, "obs.priv1@pollsentry.ng", "observer")
    confirmer = _signup(client, "obs.priv2@pollsentry.ng", "observer")
    ids = [
        client.get("/auth/me", headers=_auth(tok)).json()["id"]
        for tok in (reporter, confirmer)
    ]
    rep_id = _submit_report(client, reporter, _make_blank_no_face_jpeg())["id"]
    base = f"/reports/{rep_id}"
    headers = _auth(confirmer)
    for path, body, code in (
        ("confirm", {"note": NOTE}, 200),
        ("notice-check", {"text_override": "Voting closes at 12 noon"}, 200),
        ("alert", {}, 201),
        ("all-clear", None, 201),
    ):
        assert client.post(f"{base}/{path}", headers=headers, json=body).status_code == code

    for viewer in ({}, _auth(voter)):
        for path in (base, "/reports", "/incidents", "/alerts"):
            res = client.get(path, headers=viewer)
            assert res.status_code == 200
            assert NOTE not in res.text
            assert all(observer_id not in res.text for observer_id in ids)

        detail = client.get(base, headers=viewer).json()
        # The public still sees that it was confirmed, when, and the hash chain
        assert detail["report"]["confirmation_count"] == 1
        assert detail["confirmations"][0]["confirmer_id"] is None
        assert detail["confirmations"][0]["note"] is None
        assert detail["confirmations"][0]["created_at"]
        assert detail["all_clear"]["sent_by_observer_id"] is None
        assert all(a["actor_id"] is None and a["hash"] for a in detail["audit_log"])

    # Observers keep the full record
    full = client.get(base, headers=headers).json()
    assert full["report"]["reporter_id"] == ids[0]
    assert full["confirmations"][0]["confirmer_id"] == ids[1]
    assert full["confirmations"][0]["note"] == NOTE
    assert full["all_clear"]["sent_by_observer_id"] == ids[1]
    assert all(a["actor_id"] in ids for a in full["audit_log"])


def test_voter_sees_reporter_id_only_on_own_report(
    step15_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    owner = _signup(client, "voter.own@pollsentry.ng", "voter")
    other = _signup(client, "voter.other@pollsentry.ng", "voter")
    owner_id = client.get("/auth/me", headers=_auth(owner)).json()["id"]
    created = _submit_report(client, owner, _make_blank_no_face_jpeg())
    assert created["reporter_id"] == owner_id
    url = f"/reports/{created['id']}"
    assert client.get(url, headers=_auth(owner)).json()["report"]["reporter_id"] == owner_id
    assert client.get(url, headers=_auth(other)).json()["report"]["reporter_id"] is None
    assert client.get(url).json()["report"]["reporter_id"] is None


def test_demo_detail_hides_notes_and_still_resets(
    step15_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    items = client.get("/demo/reports").json()["items"]
    # Fixed sample reporter ids stay, so the two-person rule still shows in Demo Mode
    assert all(r["reporter_id"].startswith("22222222-") for r in items)
    demo_id = next(r["id"] for r in items if r["category"] == "late_start")
    assert client.post(f"/demo/reports/{demo_id}/confirm", json={"note": NOTE}).status_code == 200
    res = client.get(f"/demo/reports/{demo_id}")
    assert NOTE not in res.text
    assert res.json()["confirmations"][0]["confirmer_id"] is None
    assert all(a["actor_id"] is None for a in res.json()["audit_log"])
    assert client.post("/demo/reset").json()["reports_seeded"] == 4
    assert client.get(f"/demo/reports/{demo_id}").status_code == 404


def test_rejection_and_unblur_reasons_hidden_from_public_and_voters(
    step15_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter.reason@pollsentry.ng", "voter")
    observer = _auth(_signup(client, "obs.reason@pollsentry.ng", "observer"))
    rejected = "Observer Ada says this is an old photo"
    unblurred = "Observer Bola saw this person sharing cash"
    rep_id = _submit_report(client, voter, _make_blank_no_face_jpeg())["id"]
    url = f"/reports/{rep_id}"
    res = client.post(f"{url}/reject", headers=observer, json={"reason": rejected})
    assert res.status_code == 200
    with Session(step15_env["engine"]) as session:  # type: ignore[arg-type]
        row = session.get(Report, UUID(str(rep_id)))
        assert row is not None
        row.unblur_reason = unblurred
        session.add(row)
        session.commit()

    # Hidden even from the voter who sent the report
    for viewer in ({}, _auth(voter)):
        for path in (url, "/reports", "/incidents", "/alerts"):
            text = client.get(path, headers=viewer).text
            assert rejected not in text
            assert unblurred not in text
        report = client.get(url, headers=viewer).json()["report"]
        assert report["status"] == "rejection_pending_review"
        assert report["rejection_reason"] is None
        assert report["unblur_reason"] is None
    status = client.get(f"{url}/status", headers=_auth(voter))
    assert status.status_code == 200
    assert rejected not in status.text

    report = client.get(url, headers=observer).json()["report"]
    assert report["rejection_reason"] == rejected
    assert report["unblur_reason"] == unblurred


def test_demo_rejection_reason_hidden(
    step15_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    items = client.get("/demo/reports").json()["items"]
    demo_id = next(r["id"] for r in items if r["category"] == "late_start")
    res = client.post(f"/demo/reports/{demo_id}/reject", json={"reason": NOTE})
    assert res.status_code == 200
    assert NOTE not in client.get(f"/demo/reports/{demo_id}").text
    assert NOTE not in client.get("/demo/reports").text

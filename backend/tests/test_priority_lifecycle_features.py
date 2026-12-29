"""Tests for why-alert receipts, duplicate-to-confirm matching, offline idempotency, and ageing/recheck/correction."""

from collections.abc import Generator
from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, select

from app.api.deps import get_db
from app.core.auth import get_supabase_client
from app.db.seed import seed_database
from app.main import app
from app.models.tables import AuditLog, Confirmation, Report
from app.services.audit import verify_audit_chain
from app.services.storage import StorageService, get_storage_service
from tests.test_auth import FakeSupabaseClient


@pytest.fixture()
def env(tmp_path: Path) -> Generator[tuple[TestClient, object], None, None]:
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
        yield client, engine

    app.dependency_overrides.clear()


def _signup(client: TestClient, email: str, role: str, *, device_id: str | None = None) -> str:
    headers = {"X-Device-Id": device_id} if device_id else {}
    res = client.post(
        "/auth/signup",
        headers=headers,
        json={"email": email, "password": "Password123!", "role": role},
    )
    assert res.status_code == 201
    return str(res.json()["access_token"])


def _auth(token: str, *, device_id: str | None = None, idem: str | None = None) -> dict[str, str]:
    headers = {"Authorization": f"Bearer {token}"}
    if device_id:
        headers["X-Device-Id"] = device_id
    if idem:
        headers["Idempotency-Key"] = idem
    return headers


def _create_report(
    client: TestClient,
    token: str,
    *,
    pu_code: str = "FCT/AMAC/01/001",
    pu_name: str = "Wuse II Primary School",
    category: str = "vote_buying",
    severity: str = "high",
    what: str = "Agents sharing cash near the queue entrance gate.",
    idem: str | None = None,
    client_request_id: str | None = None,
    device_id: str | None = None,
    photo: bytes | None = None,
):
    data: dict[str, str] = {
        "polling_unit_name": pu_name,
        "polling_unit_code": pu_code,
        "latitude": "9.0765",
        "longitude": "7.4754",
        "what_happened": what,
        "category": category,
        "severity": severity,
    }
    if client_request_id is not None:
        data["client_request_id"] = client_request_id
    files = {"photo": ("evidence.png", photo, "image/png")} if photo else None
    return client.post(
        "/reports",
        headers=_auth(token, device_id=device_id, idem=idem),
        data=data,
        files=files,
    )


def test_offline_idempotency_reports_and_actions(
    env: tuple[TestClient, object],
) -> None:
    client, engine = env
    voter_a = _signup(client, "idem.voter.a@pollsentry.ng", "voter")
    voter_b = _signup(client, "idem.voter.b@pollsentry.ng", "voter")
    obs = _signup(client, "idem.obs@pollsentry.ng", "observer")

    # 1. Repeat POST /reports with same Idempotency-Key -> exact replay, 1 DB row
    first = _create_report(
        client,
        voter_a,
        idem="offline-queue-key-001",
        photo=b"png-fake-evidence-bytes-1234",
    )
    assert first.status_code == 201
    assert first.headers.get("x-idempotent-replay") is None
    first_body = first.json()

    replay = _create_report(
        client,
        voter_a,
        idem="offline-queue-key-001",
        photo=b"png-fake-evidence-bytes-1234",
    )
    assert replay.status_code == 201
    assert replay.headers.get("x-idempotent-replay") == "true"
    assert replay.json()["report"]["id"] == first_body["report"]["id"]
    assert replay.json()["withdraw_code"] == first_body["withdraw_code"]

    # Same key with DIFFERENT payload -> 409 IDEMPOTENCY_KEY_CONFLICT
    conflict = _create_report(
        client,
        voter_a,
        idem="offline-queue-key-001",
        what="Different description using the same offline key.",
    )
    assert conflict.status_code == 409
    assert conflict.json()["code"] == "IDEMPOTENCY_KEY_CONFLICT"

    # Another user using the same key gets their OWN resource (no cross-user leak)
    other_user = _create_report(
        client,
        voter_b,
        idem="offline-queue-key-001",
        photo=b"png-fake-evidence-bytes-1234",
    )
    assert other_user.status_code == 201
    assert other_user.json()["report"]["id"] != first_body["report"]["id"]

    # Offline retry on confirm / alert also replays safely
    rep_id = first_body["report"]["id"]
    c1 = client.post(
        f"/reports/{rep_id}/confirm",
        headers=_auth(obs, idem="confirm-retry-1"),
        json={"note": "Confirmed on site"},
    )
    c2 = client.post(
        f"/reports/{rep_id}/confirm",
        headers=_auth(obs, idem="confirm-retry-1"),
        json={"note": "Confirmed on site"},
    )
    assert c1.status_code == 200 and c2.status_code == 200
    assert c2.headers.get("x-idempotent-replay") == "true"
    assert c2.json()["confirmation"]["id"] == c1.json()["confirmation"]["id"]

    with Session(engine) as s:  # type: ignore[arg-type]
        assert len(s.exec(select(Report)).all()) == 2
        assert len(s.exec(select(Confirmation)).all()) == 1
        assert verify_audit_chain(s).status == "VALID"

    # Demo offline idempotency cleared cleanly on POST /demo/reset
    demo1 = client.post(
        "/demo/reports",
        headers={"Idempotency-Key": "demo-retry-key"},
        data={
            "polling_unit_name": "Wuse II Primary School",
            "polling_unit_code": "FCT/AMAC/01/001",
            "latitude": "9.0765",
            "longitude": "7.4754",
            "what_happened": "Queued demo offline report test.",
            "category": "late_start",
            "severity": "medium",
        },
    )
    assert demo1.status_code == 201
    demo_rep = client.post(
        "/demo/reports",
        headers={"Idempotency-Key": "demo-retry-key"},
        data={
            "polling_unit_name": "Wuse II Primary School",
            "polling_unit_code": "FCT/AMAC/01/001",
            "latitude": "9.0765",
            "longitude": "7.4754",
            "what_happened": "Queued demo offline report test.",
            "category": "late_start",
            "severity": "medium",
        },
    )
    assert demo_rep.status_code == 201
    assert demo_rep.headers.get("x-idempotent-replay") == "true"

    assert client.post("/demo/reset").status_code == 200
    demo_after_reset = client.post(
        "/demo/reports",
        headers={"Idempotency-Key": "demo-retry-key"},
        data={
            "polling_unit_name": "Wuse II Primary School",
            "polling_unit_code": "FCT/AMAC/01/001",
            "latitude": "9.0765",
            "longitude": "7.4754",
            "what_happened": "Queued demo offline report test.",
            "category": "late_start",
            "severity": "medium",
        },
    )
    assert demo_after_reset.status_code == 201
    assert demo_after_reset.headers.get("x-idempotent-replay") is None
    assert demo_after_reset.json()["report"]["id"] != demo1.json()["report"]["id"]


def test_duplicate_to_confirm_matching_enforces_two_person_rule(
    env: tuple[TestClient, object],
) -> None:
    client, engine = env
    voter1 = _signup(client, "dup.v1@pollsentry.ng", "voter")
    voter2 = _signup(client, "dup.v2@pollsentry.ng", "voter")
    obs_primary = _signup(client, "dup.obs@pollsentry.ng", "observer", device_id="obs-shared-device-99999")
    obs_alt_voter = _signup(client, "dup.obs+alt@pollsentry.ng", "voter")

    r1 = _create_report(client, voter1, what="First voter sees ballot materials missing.")
    assert r1.status_code == 201
    assert r1.json()["matched_incident"] is None
    r1_id = r1.json()["report"]["id"]

    # Second voter filing duplicate sees matched_incident hint, but status remains reported (no auto-confirm)
    r2 = _create_report(client, voter2, what="Second voter also sees materials missing.")
    assert r2.status_code == 201
    assert r2.json()["report"]["status"] == "reported"
    match_meta = r2.json()["matched_incident"]
    assert match_meta is not None
    assert match_meta["report_count"] == 2
    assert match_meta["confirmed_count"] == 0
    assert match_meta["already_confirmed"] is False
    r2_id = r2.json()["report"]["id"]

    # Third duplicate filed by obs_primary (directly) and fourth filed by obs_primary's +alt mailbox
    r3 = _create_report(client, obs_primary, what="Observer also spotted missing ink pads.")
    r4 = _create_report(client, obs_alt_voter, what="Same mailbox second account report.")
    r3_id = r3.json()["report"]["id"]
    r4_id = r4.json()["report"]["id"]

    # GET /reports/{id}/duplicates shows siblings cleanly without PII
    dups = client.get(f"/reports/{r1_id}/duplicates", headers=_auth(obs_primary))
    assert dups.status_code == 200
    assert dups.json()["report_count"] == 4
    by_sib = {item["report_id"]: item for item in dups.json()["items"]}
    assert by_sib[r2_id]["eligible_to_confirm"] is True
    assert by_sib[r3_id]["eligible_to_confirm"] is False
    assert "dup.v2@pollsentry.ng" not in dups.text

    # Voter cannot match-confirm
    assert (
        client.post(f"/reports/{r1_id}/match-confirm", headers=_auth(voter1)).status_code
        == 403
    )

    # Observer match-confirming R1 skips self-reported R3 and same-mailbox R4, links R2 only, adds 1 confirmation
    mc = client.post(
        f"/reports/{r1_id}/match-confirm",
        headers=_auth(obs_primary, device_id="obs-shared-device-99999"),
        json={"note": "Confirmed on site for duplicate cluster."},
    )
    assert mc.status_code == 200
    mc_body = mc.json()
    assert mc_body["matched_report_ids"] == [r2_id]
    assert set(mc_body["skipped_self_reported_ids"]) == {r3_id, r4_id}
    assert mc_body["confirmed_count"] == 1
    assert mc_body["danger_level"] == "Low"

    # R3 and R4 stay unconfirmed; R2 shows confirmed via parent R1 in follow status
    assert client.get(f"/reports/{r3_id}").json()["report"]["status"] == "reported"
    assert client.get(f"/reports/{r4_id}").json()["report"]["status"] == "reported"
    r2_follow = client.get(f"/reports/{r2_id}/status", headers=_auth(voter2)).json()
    assert r2_follow["status"] == "confirmed"
    assert r2_follow["matched_report_id"] == r1_id
    assert r2_follow["confirmed_at"] is not None

    with Session(engine) as s:  # type: ignore[arg-type]
        actions = [a.action for a in s.exec(select(AuditLog)).all()]
        assert "DUPLICATE_CONFIRMED" in actions
        assert verify_audit_chain(s).status == "VALID"


def test_why_alert_receipt_and_ageing_recheck_correction(
    env: tuple[TestClient, object],
) -> None:
    client, engine = env
    voter = _signup(client, "life.voter@pollsentry.ng", "voter")
    obs1 = _signup(client, "life.obs1@pollsentry.ng", "observer")
    obs2 = _signup(client, "life.obs2@pollsentry.ng", "observer")

    created = _create_report(
        client,
        voter,
        category="late_start",
        severity="medium",
        what="Official polling booth opening delayed 45 minutes.",
        photo=b"raw-photo-evidence-hash-test",
    )
    assert created.status_code == 201
    rep_id = created.json()["report"]["id"]
    rep_summary = created.json()["report"]
    assert rep_summary["freshness_status"] == "fresh"
    assert rep_summary["needs_recheck"] is False
    assert rep_summary["is_stale"] is False

    # Self-recheck and self-correction must be blocked
    assert (
        client.post(
            f"/reports/{rep_id}/recheck",
            headers=_auth(voter),
            json={"outcome": "still_active"},
        ).status_code
        == 403
    )
    voter_as_obs = _signup(client, "life.voter.obs@pollsentry.ng", "observer")
    own_rep_id = _create_report(client, voter_as_obs).json()["report"]["id"]
    assert (
        client.post(
            f"/reports/{own_rep_id}/recheck",
            headers=_auth(voter_as_obs),
            json={"outcome": "still_active"},
        ).json()["code"]
        == "SELF_CONFIRMATION_FORBIDDEN"
    )
    assert (
        client.post(
            f"/reports/{own_rep_id}/correct",
            headers=_auth(voter_as_obs),
            json={"severity": "low", "reason": "Self edit should fail."},
        ).json()["code"]
        == "SELF_CONFIRMATION_FORBIDDEN"
    )

    # Confirm, notice-check, and publish Alert
    assert client.post(f"/reports/{rep_id}/confirm", headers=_auth(obs1), json={}).status_code == 200
    assert (
        client.post(
            f"/reports/{rep_id}/notice-check",
            headers=_auth(obs1),
            json={"text_override": "Voting closes at 2:30 PM as stated on official portal."},
        ).status_code
        == 200
    )
    alert_res = client.post(f"/reports/{rep_id}/alert", headers=_auth(obs1), json={})
    assert alert_res.status_code == 201
    alert_id = alert_res.json()["id"]

    # Public GET /alerts and GET /alerts/{id}/receipt expose complete tamper-evident why-alert receipt without PII
    alerts = client.get("/alerts?lang=en").json()
    assert alerts["total"] == 1
    public_item = alerts["items"][0]
    why = public_item["why_alert"]
    assert why is not None
    assert why["two_person_verified"] is True
    assert why["confirmed_count"] == 1
    assert why["independent_confirmers_count"] == 1
    assert why["notice_check_status"] == "matched"
    assert why["notice_source_domain"] == "www.inecnigeria.org"
    assert why["photo_sha256"] == rep_summary["photo_sha256"]
    assert why["confirmed_at"] is not None
    assert why["alerted_at"] is not None
    assert "two_person_rule_met" in why["reason_codes"]
    assert "life.voter@pollsentry.ng" not in str(public_item)
    assert "life.obs1@pollsentry.ng" not in str(public_item)

    receipt_res = client.get(f"/alerts/{alert_id}/receipt?lang=pcm")
    assert receipt_res.status_code == 200
    assert receipt_res.json()["why_alert"]["audit_hash"] == why["audit_hash"]
    assert "two-person rule" in receipt_res.json()["why_alert"]["summary"]

    # Push timestamps back 4 hours to test Ageing -> stale & needs_recheck
    with Session(engine) as s:  # type: ignore[arg-type]
        old_ts = datetime.now(timezone.utc) - timedelta(hours=4)
        db_rep = s.get(Report, UUID(rep_id))
        assert db_rep is not None
        db_rep.created_at = old_ts
        s.add(db_rep)
        for conf in s.exec(select(Confirmation).where(Confirmation.report_id == UUID(rep_id))).all():
            conf.created_at = old_ts
            s.add(conf)
        from app.models.tables import Alert

        db_alert = s.get(Alert, UUID(alert_id))
        assert db_alert is not None
        db_alert.created_at = old_ts
        s.add(db_alert)
        s.commit()

    stale_reports = client.get("/reports?stale_only=true").json()
    assert stale_reports["total"] == 1
    assert stale_reports["items"][0]["freshness_status"] == "stale"
    assert stale_reports["items"][0]["age_minutes"] >= 180

    # Observer rechecks 'could_not_verify' then 'still_active' (resets freshness timer!)
    rc1 = client.post(
        f"/reports/{rep_id}/recheck",
        headers=_auth(obs2),
        json={"outcome": "could_not_verify", "note": "Crowd blocked gate view."},
    )
    assert rc1.status_code == 200
    assert rc1.json()["freshness_status"] == "needs_recheck"

    rc2 = client.post(
        f"/reports/{rep_id}/recheck",
        headers=_auth(obs2),
        json={"outcome": "still_active", "note": "Saw tension near gate on second visit."},
    )
    assert rc2.status_code == 200
    assert rc2.json()["freshness_status"] == "fresh"
    assert rc2.json()["recheck_count"] == 2

    # Voter GET /reports/{id} hides observer identity & note on rechecks, but shows outcome & timestamps
    voter_detail = client.get(f"/reports/{rep_id}", headers=_auth(voter)).json()
    assert len(voter_detail["rechecks"]) == 2
    assert voter_detail["rechecks"][0]["observer_id"] is None
    assert voter_detail["rechecks"][0]["note"] is None

    # Correct category to violence_intimidation -> updates Alert wording safely & keeps correction log
    bad_empty = client.post(
        f"/reports/{rep_id}/correct",
        headers=_auth(obs2),
        json={"reason": "Missing fields should fail validation"},
    )
    assert bad_empty.status_code == 422

    corr = client.post(
        f"/reports/{rep_id}/correct",
        headers=_auth(obs2),
        json={
            "category": "violence_intimidation",
            "severity": "critical",
            "polling_unit_code": "FCT/AMAC/02/004",
            "reason": "Confirmed harassment occurred at Garki Model gate, not Wuse II.",
        },
    )
    assert corr.status_code == 200
    corr_body = corr.json()
    assert corr_body["alert_updated"] is True
    assert corr_body["previous_category"] == "late_start"
    assert corr_body["new_category"] == "violence_intimidation"
    assert corr_body["new_polling_unit_code"] == "FCT/AMAC/02/004"

    # Public alert now reflects corrected unit + stay-safe violence wording (NO 'Go vote'!)
    updated_alerts = client.get("/alerts?lang=en").json()["items"]
    assert updated_alerts[0]["polling_unit_code"] == "FCT/AMAC/02/004"
    assert updated_alerts[0]["category"] == "violence_intimidation"
    assert "proceed to vote" not in updated_alerts[0]["text"].lower()
    assert "all-clear" in updated_alerts[0]["text"].lower()
    assert updated_alerts[0]["correction_count"] == 1
    assert "alert_corrected" in updated_alerts[0]["why_alert"]["reason_codes"]

    # Send All-Clear -> freshness_status becomes 'resolved' and all_clear_at is set on receipt
    ac = client.post(f"/reports/{rep_id}/all-clear", headers=_auth(obs2))
    assert ac.status_code == 201
    final_receipt = client.get(f"/alerts/{ac.json()['id']}/receipt").json()
    assert final_receipt["why_alert"]["all_clear_at"] is not None
    assert final_receipt["why_alert"]["freshness_status"] == "resolved"
    assert "all_clear_published" in final_receipt["why_alert"]["reason_codes"]

    with Session(engine) as s:  # type: ignore[arg-type]
        assert verify_audit_chain(s).status == "VALID"

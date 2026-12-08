import asyncio
from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel

from app.api.deps import get_db
from app.core.auth import get_supabase_client
from app.db.seed import seed_database
from app.main import app
from app.services.audit import verify_audit_chain
from app.services.storage import StorageService, get_storage_service
from tests.test_auth import FakeSupabaseClient


@pytest.fixture()
def step14_env(tmp_path: Path) -> Generator[dict[str, object], None, None]:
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
                "email": "admin14@pollsentry.ng",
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
        yield {"client": client, "engine": engine}

    app.dependency_overrides.clear()


def _signup(client: TestClient, email: str, role: str) -> tuple[str, str]:
    res = client.post(
        "/auth/signup",
        json={"email": email, "password": "Password123!", "role": role},
    )
    assert res.status_code == 201
    body = res.json()
    return str(body["access_token"]), str(body["user"]["id"])


def _login_admin(client: TestClient) -> str:
    res = client.post(
        "/auth/login",
        json={"email": "admin14@pollsentry.ng", "password": "AdminPassword123!"},
    )
    assert res.status_code == 200
    return str(res.json()["access_token"])


def _create_report(client: TestClient, token: str) -> str:
    res = client.post(
        "/reports",
        headers={"Authorization": f"Bearer {token}"},
        data={
            "polling_unit_name": "Wuse II Primary School",
            "polling_unit_code": "FCT/AMAC/01/001",
            "latitude": "9.0765",
            "longitude": "7.4754",
            "what_happened": "Fake rumour claiming voting postponed in Wuse II.",
            "category": "late_start",
            "severity": "medium",
        },
    )
    assert res.status_code == 201
    return str(res.json()["report"]["id"])


def test_reject_sets_pending_review_and_blocks_confirm_alert_and_non_toggle_observer(
    step14_env: dict[str, object],
) -> None:
    client: TestClient = step14_env["client"]  # type: ignore[assignment]
    admin = _login_admin(client)
    voter, voter_id = _signup(client, "voter14a@pollsentry.ng", "voter")
    obs1, obs1_id = _signup(client, "obs14a1@pollsentry.ng", "observer")
    obs2, obs2_id = _signup(client, "obs14a2@pollsentry.ng", "observer")
    obs_no_toggle, _ = _signup(client, "obs14a3@pollsentry.ng", "observer")

    rep_id = _create_report(client, voter)

    # Observer 1 rejects -> status is rejection_pending_review (NOT final rejected)
    rej = client.post(
        f"/reports/{rep_id}/reject",
        headers={"Authorization": f"Bearer {obs1}"},
        json={"reason": "Witnessed calm queue, claim looks false."},
    )
    assert rej.status_code == 200
    assert rej.json()["status"] == "rejection_pending_review"

    # Cannot confirm or alert while rejection_pending_review -> 409
    assert (
        client.post(
            f"/reports/{rep_id}/confirm",
            headers={"Authorization": f"Bearer {obs2}"},
        ).status_code
        == 409
    )
    client.post(
        f"/reports/{rep_id}/notice-check",
        headers={"Authorization": f"Bearer {obs2}"},
    )
    assert (
        client.post(
            f"/reports/{rep_id}/alert",
            headers={"Authorization": f"Bearer {obs2}"},
        ).status_code
        == 409
    )

    # Voter gets 403 on both new endpoints
    assert (
        client.get(
            "/reports/rejected-pending-review",
            headers={"Authorization": f"Bearer {voter}"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/reports/{rep_id}/review-rejection",
            headers={"Authorization": f"Bearer {voter}"},
            json={"decision": "agree"},
        ).status_code
        == 403
    )

    # Observer without second-review toggle gets 403 on GET & POST
    assert (
        client.get(
            "/reports/rejected-pending-review",
            headers={"Authorization": f"Bearer {obs_no_toggle}"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/reports/{rep_id}/review-rejection",
            headers={"Authorization": f"Bearer {obs_no_toggle}"},
            json={"decision": "agree"},
        ).status_code
        == 403
    )

    # Non-admin cannot toggle second-review; Admin can toggle on obs1 & obs2
    assert (
        client.patch(
            f"/admin/observers/{obs2_id}/second-review",
            headers={"Authorization": f"Bearer {obs2}"},
            json={"can_second_review": True},
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/admin/observers/{voter_id}/second-review",
            headers={"Authorization": f"Bearer {admin}"},
            json={"can_second_review": True},
        ).status_code
        == 422
    )
    assert (
        client.patch(
            f"/admin/observers/{obs1_id}/second-review",
            headers={"Authorization": f"Bearer {admin}"},
            json={"can_second_review": True},
        ).status_code
        == 200
    )
    toggle_rsp = client.patch(
        f"/admin/observers/{obs2_id}/second-review",
        headers={"Authorization": f"Bearer {admin}"},
        json={"can_second_review": True},
    )
    assert toggle_rsp.status_code == 200
    assert toggle_rsp.json()["can_second_review"] is True

    # Observer 2 sees the pending rejection with reason & no reporter PII
    queue = client.get(
        "/reports/rejected-pending-review",
        headers={"Authorization": f"Bearer {obs2}"},
    )
    assert queue.status_code == 200
    assert queue.json()["total"] == 1
    item = queue.json()["items"][0]
    assert item["report"]["id"] == rep_id
    assert item["rejected_by_observer_id"] == obs1_id
    assert item["rejection_reason"] == "Witnessed calm queue, claim looks false."
    assert item["notice_check"]["result"] == "unverified"
    assert "voter14a@pollsentry.ng" not in queue.text

    # Admin is also allowed to view pending rejection queue
    assert (
        client.get(
            "/reports/rejected-pending-review",
            headers={"Authorization": f"Bearer {admin}"},
        ).status_code
        == 200
    )

    # Observer 1 cannot review their own rejection -> 403 SELF_REVIEW_FORBIDDEN
    self_rev = client.post(
        f"/reports/{rep_id}/review-rejection",
        headers={"Authorization": f"Bearer {obs1}"},
        json={"decision": "agree"},
    )
    assert self_rev.status_code == 403
    assert self_rev.json()["code"] == "SELF_REVIEW_FORBIDDEN"


def test_second_observer_agree_finalizes_rejected_and_audit_chain_valid(
    step14_env: dict[str, object],
) -> None:
    client: TestClient = step14_env["client"]  # type: ignore[assignment]
    engine = step14_env["engine"]
    admin = _login_admin(client)
    voter, _ = _signup(client, "voter14b@pollsentry.ng", "voter")
    obs1, _ = _signup(client, "obs14b1@pollsentry.ng", "observer")
    obs2, obs2_id = _signup(client, "obs14b2@pollsentry.ng", "observer")

    client.patch(
        f"/admin/observers/{obs2_id}/second-review",
        headers={"Authorization": f"Bearer {admin}"},
        json={"can_second_review": True},
    )

    rep_id = _create_report(client, voter)
    assert (
        client.post(
            f"/reports/{rep_id}/reject",
            headers={"Authorization": f"Bearer {obs1}"},
            json={"reason": "Verified no disruption at polling unit."},
        ).status_code
        == 200
    )

    # Observer 2 agrees -> status is final rejected
    agree = client.post(
        f"/reports/{rep_id}/review-rejection",
        headers={"Authorization": f"Bearer {obs2}"},
        json={"decision": "agree", "note": "Confirmed on-site, no issue here."},
    )
    assert agree.status_code == 200
    body = agree.json()
    assert body["status"] == "rejected"
    assert body["review"]["review_decision"] == "agree"
    assert body["review"]["reviewed_by_observer_id"] == obs2_id

    # Final rejected report cannot be confirmed, alerted, or reviewed again
    assert (
        client.post(
            f"/reports/{rep_id}/confirm",
            headers={"Authorization": f"Bearer {obs2}"},
        ).status_code
        == 409
    )
    assert (
        client.post(
            f"/reports/{rep_id}/review-rejection",
            headers={"Authorization": f"Bearer {obs2}"},
            json={"decision": "overturn"},
        ).status_code
        == 409
    )

    detail = client.get(f"/reports/{rep_id}").json()
    actions = [entry["action"] for entry in detail["audit_log"]]
    assert actions == ["REPORT_CREATED", "REPORT_REJECTED", "REJECTION_REVIEWED"]

    with Session(engine) as session:  # type: ignore[arg-type]
        integrity = verify_audit_chain(session)
        assert integrity.status == "VALID"


def test_second_observer_overturn_returns_to_reported_and_different_observer_confirms(
    step14_env: dict[str, object],
) -> None:
    client: TestClient = step14_env["client"]  # type: ignore[assignment]
    engine = step14_env["engine"]
    admin = _login_admin(client)
    voter, _ = _signup(client, "voter14c@pollsentry.ng", "voter")
    obs1, _ = _signup(client, "obs14c1@pollsentry.ng", "observer")
    obs2, obs2_id = _signup(client, "obs14c2@pollsentry.ng", "observer")
    obs3, _ = _signup(client, "obs14c3@pollsentry.ng", "observer")

    client.patch(
        f"/admin/observers/{obs2_id}/second-review",
        headers={"Authorization": f"Bearer {admin}"},
        json={"can_second_review": True},
    )

    rep_id = _create_report(client, voter)
    assert (
        client.post(
            f"/reports/{rep_id}/reject",
            headers={"Authorization": f"Bearer {obs1}"},
            json={"reason": "Wrong polling unit maybe."},
        ).status_code
        == 200
    )

    # Observer 2 overturns -> status returns to reported (waiting for confirmation)
    overturn = client.post(
        f"/reports/{rep_id}/review-rejection",
        headers={"Authorization": f"Bearer {obs2}"},
        json={"decision": "overturn", "note": "Polling unit is valid; needs confirm."},
    )
    assert overturn.status_code == 200
    assert overturn.json()["status"] == "reported"

    # Observer 1 & Observer 2 who acted in rejection/review cannot confirm
    assert (
        client.post(
            f"/reports/{rep_id}/confirm",
            headers={"Authorization": f"Bearer {obs1}"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/reports/{rep_id}/confirm",
            headers={"Authorization": f"Bearer {obs2}"},
        ).status_code
        == 403
    )

    # Observer 3 (different observer) can confirm + run notice check + send alert
    assert (
        client.post(
            f"/reports/{rep_id}/confirm",
            headers={"Authorization": f"Bearer {obs3}"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/reports/{rep_id}/notice-check",
            headers={"Authorization": f"Bearer {obs3}"},
        ).status_code
        == 200
    )
    alert_rsp = client.post(
        f"/reports/{rep_id}/alert",
        headers={"Authorization": f"Bearer {obs3}"},
    )
    assert alert_rsp.status_code == 201
    assert alert_rsp.json()["status"] == "alerted"

    detail = client.get(f"/reports/{rep_id}").json()
    actions = [entry["action"] for entry in detail["audit_log"]]
    assert actions == [
        "REPORT_CREATED",
        "REPORT_REJECTED",
        "REJECTION_REVIEWED",
        "REPORT_CONFIRMED",
        "NOTICE_CHECKED",
        "ALERT_SENT",
    ]

    with Session(engine) as session:  # type: ignore[arg-type]
        integrity = verify_audit_chain(session)
        assert integrity.status == "VALID"

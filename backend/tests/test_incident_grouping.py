from collections.abc import Generator
from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel

from app.api.deps import get_db
from app.core.auth import get_supabase_client
from app.db.seed import seed_database
from app.main import app
from app.models.tables import Report
from app.services.storage import StorageService, get_storage_service
from tests.test_auth import FakeSupabaseClient


@pytest.fixture()
def grouping_env(tmp_path: Path) -> Generator[tuple[TestClient, object], None, None]:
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


def _signup(client: TestClient, email: str, role: str) -> str:
    res = client.post(
        "/auth/signup",
        json={"email": email, "password": "Password123!", "role": role},
    )
    assert res.status_code == 201
    return str(res.json()["access_token"])


def test_duplicate_reports_group_by_unit_category_window_and_api_danger_level(
    grouping_env: tuple[TestClient, object],
) -> None:
    client, engine = grouping_env

    reporter_tok = _signup(client, "rep1.group@pollsentry.ng", "voter")
    voter2_tok = _signup(client, "v2.group@pollsentry.ng", "voter")
    obs_tok = _signup(client, "obs.group@pollsentry.ng", "observer")

    # 5 duplicate reports for the same unit + category within close window -> ONE incident
    report_ids: list[str] = []
    for idx in range(5):
        res = client.post(
            "/reports",
            headers={"Authorization": f"Bearer {reporter_tok}"},
            data={
                "polling_unit_name": "Wuse II Primary School",
                "polling_unit_code": "FCT/AMAC/01/001",
                "latitude": "9.0765",
                "longitude": "7.4754",
                "what_happened": f"Duplicate late start report #{idx + 1} at the gate.",
                "category": "late_start",
                "severity": "medium" if idx < 4 else "high",
            },
        )
        assert res.status_code == 201
        report_ids.append(res.json()["report"]["id"])

    # Create 1 report for the SAME unit + category pushed 4 hours earlier (outside 2h window)
    old_res = client.post(
        "/reports",
        headers={"Authorization": f"Bearer {reporter_tok}"},
        data={
            "polling_unit_name": "Wuse II Primary School",
            "polling_unit_code": "FCT/AMAC/01/001",
            "latitude": "9.0765",
            "longitude": "7.4754",
            "what_happened": "Morning delay 4 hours before current incident window.",
            "category": "late_start",
            "severity": "low",
        },
    )
    assert old_res.status_code == 201
    old_id = old_res.json()["report"]["id"]
    with Session(engine) as s:  # type: ignore[arg-type]
        old_rep = s.get(Report, UUID(old_id))
        assert old_rep is not None
        old_rep.created_at = datetime.now(timezone.utc) - timedelta(hours=4)
        s.add(old_rep)
        s.commit()

    # Add 2 witness taps ("I saw it too") on members of the 5-report group
    assert (
        client.post(
            f"/reports/{report_ids[0]}/witness",
            headers={"Authorization": f"Bearer {voter2_tok}"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/reports/{report_ids[1]}/witness",
            headers={"Authorization": f"Bearer {obs_tok}"},
        ).status_code
        == 200
    )

    # Public view hides unconfirmed reports; observer queue still groups them:
    # 2 incidents (the 5 recent grouped into 1 + the 4h-old one)
    assert client.get("/incidents").json()["total"] == 0
    inc_res = client.get(
        "/incidents", headers={"Authorization": f"Bearer {obs_tok}"}
    )
    assert inc_res.status_code == 200
    assert inc_res.json()["total"] == 2
    cluster = inc_res.json()["items"][0]
    assert cluster["report_count"] == 5
    assert cluster["confirmed_count"] == 0
    assert cluster["danger_level"] == "Unconfirmed"
    assert cluster["witness_count"] == 2
    assert cluster["status"] == "reported"
    assert cluster["severity"] == "high"
    assert client.get("/alerts").json()["total"] == 0

    # Voter cannot confirm (ROLE_NOT_ALLOWED), and observer cannot confirm own report (SELF_CONFIRMATION_FORBIDDEN)
    voter_conf = client.post(
        f"/reports/{report_ids[0]}/confirm",
        headers={"Authorization": f"Bearer {reporter_tok}"},
    )
    assert voter_conf.status_code == 403
    assert voter_conf.json()["code"] == "ROLE_NOT_ALLOWED"

    obs2_tok = _signup(client, "obs2.group@pollsentry.ng", "observer")
    own_obs_rep = client.post(
        "/reports",
        headers={"Authorization": f"Bearer {obs2_tok}"},
        data={
            "polling_unit_name": "Garki Model Primary School",
            "polling_unit_code": "FCT/AMAC/02/004",
            "latitude": "9.0333",
            "longitude": "7.4889",
            "what_happened": "Observer own report must require another observer to confirm.",
            "category": "other",
            "severity": "low",
        },
    ).json()["report"]["id"]
    self_conf = client.post(
        f"/reports/{own_obs_rep}/confirm",
        headers={"Authorization": f"Bearer {obs2_tok}"},
    )
    assert self_conf.status_code == 403
    assert self_conf.json()["code"] == "SELF_CONFIRMATION_FORBIDDEN"

    # Progression of API danger_level word: 1=Low, 2=Medium, 3=High, 4=Critical
    expected_levels = [(0, "Low"), (1, "Medium"), (2, "High"), (3, "Critical")]
    for idx, level_word in expected_levels:
        assert (
            client.post(
                f"/reports/{report_ids[idx]}/confirm",
                headers={"Authorization": f"Bearer {obs_tok}"},
            ).status_code
            == 200
        )
        assert (
            client.post(
                f"/reports/{report_ids[idx]}/notice-check",
                headers={"Authorization": f"Bearer {obs_tok}"},
            ).status_code
            == 200
        )
        # Public cluster contains only the reports confirmed so far; the
        # remaining unconfirmed duplicates must not inflate it.
        cur = next(
            i
            for i in client.get("/incidents").json()["items"]
            if i["polling_unit_code"] == "FCT/AMAC/01/001"
        )
        assert cur["report_count"] == idx + 1
        assert cur["confirmed_count"] == idx + 1
        assert cur["danger_level"] == level_word
        assert cur["witness_count"] == min(idx + 1, 2)  # stays separate!

    # Publish alert on TWO of the grouped reports -> GET /alerts collapses them into ONE card!
    assert (
        client.post(
            f"/reports/{report_ids[0]}/alert",
            headers={"Authorization": f"Bearer {obs_tok}"},
        ).status_code
        == 201
    )
    assert (
        client.post(
            f"/reports/{report_ids[1]}/alert",
            headers={"Authorization": f"Bearer {obs_tok}"},
        ).status_code
        == 201
    )

    alerts_res = client.get("/alerts")
    assert alerts_res.status_code == 200
    assert alerts_res.json()["total"] == 1
    alert_item = alerts_res.json()["items"][0]
    assert alert_item["report_count"] == 4  # 5th duplicate is still unconfirmed
    assert alert_item["confirmed_count"] == 4
    assert alert_item["danger_level"] == "Critical"
    assert alert_item["witness_count"] == 2
    assert "rep1.group@pollsentry.ng" not in str(alert_item)

    # Demo Mode grouping & Reset Demo isolation
    demo_before = client.get("/demo/incidents").json()
    assert demo_before["total"] == 4
    dup_demo = client.post(
        "/demo/reports",
        data={
            "polling_unit_name": "Wuse II Primary School",
            "polling_unit_code": "FCT/AMAC/01/001",
            "latitude": "9.0765",
            "longitude": "7.4754",
            "what_happened": "Second demo voter reporting the exact same late start.",
            "category": "late_start",
            "severity": "medium",
        },
    )
    assert dup_demo.status_code == 201
    demo_grouped = client.get("/demo/incidents").json()
    assert demo_grouped["total"] == 4  # 5 demo reports grouped into 4 incidents!
    wuse_inc = next(
        i for i in demo_grouped["items"] if i["polling_unit_code"] == "FCT/AMAC/01/001"
    )
    assert wuse_inc["report_count"] == 2
    assert wuse_inc["danger_level"] == "Unconfirmed"

    # Real public incidents: only the confirmed Wuse II cluster. The observer
    # queue still sees all 3 (Wuse II cluster, 4h-old report, Garki other).
    assert client.get("/incidents").json()["total"] == 1
    assert (
        client.get(
            "/incidents", headers={"Authorization": f"Bearer {obs_tok}"}
        ).json()["total"]
        == 3
    )

    # Reset Demo clears grouped duplicate back to 1
    assert client.post("/demo/reset").status_code == 200
    demo_reset = client.get("/demo/incidents").json()
    wuse_after = next(
        i for i in demo_reset["items"] if i["polling_unit_code"] == "FCT/AMAC/01/001"
    )
    assert wuse_after["report_count"] == 1


def test_new_report_after_all_clear_opens_the_incident_again(
    grouping_env: tuple[TestClient, object],
) -> None:
    client, _ = grouping_env
    voter = {"Authorization": f"Bearer {_signup(client, 'v.again@pollsentry.ng', 'voter')}"}
    obs = {"Authorization": f"Bearer {_signup(client, 'o.again@pollsentry.ng', 'observer')}"}

    def report() -> str:
        res = client.post(
            "/reports",
            headers=voter,
            data={
                "polling_unit_name": "Wuse II Primary School",
                "polling_unit_code": "FCT/AMAC/01/001",
                "latitude": "9.0765",
                "longitude": "7.4754",
                "what_happened": "Some people are fighting near the gate.",
                "category": "violence_intimidation",
                "severity": "high",
            },
        )
        assert res.status_code == 201
        return str(res.json()["report"]["id"])

    first = report()
    for step in ("confirm", "notice-check", "alert", "all-clear"):
        assert client.post(f"/reports/{first}/{step}", headers=obs, json={}).status_code < 300
    assert client.get("/incidents").json()["items"][0]["has_all_clear"] is True

    report()
    # The new report is unconfirmed, so publicly the incident stays cleared
    # with only the confirmed report; the observer queue sees it reopen.
    incident = client.get("/incidents").json()["items"][0]
    assert incident["report_count"] == 1
    assert incident["has_all_clear"] is True
    observer_incident = client.get("/incidents", headers=obs).json()["items"][0]
    assert observer_incident["report_count"] == 2
    assert observer_incident["has_all_clear"] is False

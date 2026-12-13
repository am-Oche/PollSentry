from datetime import timedelta
from typing import Any

from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.models.tables import Alert, AllClear, AllGoodTap, Confirmation, Report
from tests.test_step15_face_blur_gps import _signup, step15_env  # noqa: F401

UNIT = "FCT/AMAC/01/001"


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _tap(client: TestClient, token: str, queue: str = "short", unit: str = UNIT) -> Any:
    return client.post(
        "/all-good",
        headers=_auth(token),
        json={"polling_unit_code": unit, "queue": queue},
    )


def _summary(client: TestClient, path: str = "/polling-units", unit: str = UNIT) -> Any:
    items = client.get(path).json()["items"]
    return next(u["all_good"] for u in items if u["code"] == unit)


def test_all_good_grouped_count_without_identity(
    step15_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter.good@pollsentry.ng", "voter")
    voter2 = _signup(client, "voter.good2@pollsentry.ng", "voter")
    observer = _signup(client, "obs.good@pollsentry.ng", "observer")
    body = {"polling_unit_code": UNIT, "queue": "short"}
    assert client.post("/all-good", json=body).status_code == 401
    assert _tap(client, voter, "huge").status_code == 422
    assert _tap(client, voter, unit="NOPE").status_code == 404
    assert _summary(client)["total"] == 0

    first = _tap(client, voter, "short")
    assert first.status_code == 201
    assert first.json()["created_at"]
    assert _tap(client, voter2, "long").status_code == 201
    assert _tap(client, observer, "long").status_code == 201

    summary = _summary(client)
    latest = summary.pop("latest_at")
    assert latest
    assert summary == {"total": 3, "short": 1, "medium": 0, "long": 2}

    public = client.get("/polling-units").text + first.text
    assert "@pollsentry.ng" not in public
    for token in (voter, voter2, observer):
        assert client.get("/auth/me", headers=_auth(token)).json()["id"] not in public


def test_one_tap_per_user_per_unit_per_hour(
    step15_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter.limit@pollsentry.ng", "voter")
    assert _tap(client, voter).status_code == 201
    again = _tap(client, voter, "long")
    assert again.status_code == 429
    assert again.json()["code"] == "ALL_GOOD_LIMIT"
    assert 1 <= again.json()["details"]["retry_after_minutes"] <= 60
    assert _summary(client)["total"] == 1
    # A different unit has its own limit
    assert _tap(client, voter, unit="FCT/AMAC/02/004").status_code == 201

    # After an hour the old tap leaves the count and a new one is allowed
    with Session(step15_env["engine"]) as session:  # type: ignore[arg-type]
        for tap in session.exec(select(AllGoodTap)).all():
            tap.created_at -= timedelta(minutes=61)
            session.add(tap)
        session.commit()
    assert _summary(client)["total"] == 0
    assert _tap(client, voter, "medium").status_code == 201
    assert _summary(client)["medium"] == 1


def test_all_good_never_changes_reports_or_alerts(
    step15_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    client.get("/demo/reports")  # seeds demo reports, one with a live alert

    def snapshot() -> list[object]:
        with Session(step15_env["engine"]) as session:  # type: ignore[arg-type]
            return [
                sorted((str(r.id), r.status) for r in session.exec(select(Report)).all()),
                len(session.exec(select(Confirmation)).all()),
                len(session.exec(select(Alert)).all()),
                len(session.exec(select(AllClear)).all()),
            ]

    before = snapshot()
    alerted_unit = "FCT/AMAC/03/012"
    for i in range(4):
        token = _signup(client, f"many{i}@pollsentry.ng", "observer")
        assert _tap(client, token, unit=alerted_unit).status_code == 201
    demo = {"polling_unit_code": alerted_unit, "queue": "short"}
    assert client.post("/demo/all-good", json=demo).status_code == 201
    assert snapshot() == before


def test_demo_all_good_isolated_and_cleared_by_reset(
    step15_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter.demo@pollsentry.ng", "voter")
    assert _tap(client, voter, "long").status_code == 201
    assert _summary(client, "/demo/polling-units")["total"] == 0

    body = {"polling_unit_code": UNIT, "queue": "short"}
    assert client.post("/demo/all-good", json=body).status_code == 201
    assert client.post("/demo/all-good", json=body).status_code == 429
    assert _summary(client, "/demo/polling-units")["short"] == 1
    assert _summary(client)["short"] == 0

    assert client.post("/demo/reset").status_code == 200
    assert _summary(client, "/demo/polling-units")["total"] == 0
    assert _summary(client)["long"] == 1
    assert client.post("/demo/all-good", json=body).status_code == 201

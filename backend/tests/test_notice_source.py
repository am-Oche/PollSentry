import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.models.tables import Notice
from app.services.notice_checker import recorded_source
from tests.test_step15_face_blur_gps import (
    _make_blank_no_face_jpeg,
    _signup,
    _submit_report,
    step15_env,  # noqa: F401
)

MATCHING_TEXT = "Flyer claims voting closes at 12 noon instead of 2:30 PM."
EXPECTED_KEYS = {
    "id",
    "report_id",
    "result",
    "notice_id",
    "notice_title",
    "source_url",
    "source_domain",
    "checked_at",
    "audit_hash",
}


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_notice_source_saved_values_and_no_observer_identity(
    step15_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter.src@pollsentry.ng", "voter")
    observer = _signup(client, "obs.src@pollsentry.ng", "observer")
    observer_id = client.get("/auth/me", headers=_auth(observer)).json()["id"]
    rep_id = _submit_report(client, voter, _make_blank_no_face_jpeg())["id"]
    url = f"/reports/{rep_id}/notice-check"

    assert client.post(url, json={"text_override": MATCHING_TEXT}).status_code == 401
    assert client.post(url, headers=_auth(voter)).status_code == 403

    none = client.post(
        url, headers=_auth(observer), json={"text_override": "Generator fuel finished."}
    ).json()
    assert none["result"] == "unverified"
    assert none["notice_title"] is None
    assert none["source_url"] is None
    assert none["source_domain"] is None

    matched = client.post(
        url, headers=_auth(observer), json={"text_override": MATCHING_TEXT}
    ).json()
    assert matched["source_url"] == "https://www.inecnigeria.org/voters/education"
    assert matched["source_domain"] == "www.inecnigeria.org"

    # The public detail repeats the same saved facts, with no observer identity
    detail = client.get(f"/reports/{rep_id}")
    check = detail.json()["notice_check"]
    assert set(check) == EXPECTED_KEYS
    assert {k: check[k] for k in EXPECTED_KEYS - {"checked_at"}} == {
        k: matched[k] for k in EXPECTED_KEYS - {"checked_at"}
    }
    assert check["audit_hash"] == detail.json()["audit_log"][-1]["hash"]
    assert observer_id not in str(check)
    assert "obs.src@pollsentry.ng" not in detail.text


@pytest.mark.parametrize("saved", ["", "  ", "INEC office", "javascript:alert(1)", "http://[x"])
def test_unusable_source_is_reported_missing(saved: str) -> None:
    assert recorded_source(Notice(title="t", body_text="b", source_url=saved)) == (None, None)
    assert recorded_source(None) == (None, None)


def test_matched_notice_without_source_is_not_invented(
    step15_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter.nosrc@pollsentry.ng", "voter")
    observer = _signup(client, "obs.nosrc@pollsentry.ng", "observer")
    with Session(step15_env["engine"]) as session:  # type: ignore[arg-type]
        for notice in session.exec(select(Notice)).all():
            notice.source_url = ""
            session.add(notice)
        session.commit()
    rep_id = _submit_report(client, voter, _make_blank_no_face_jpeg())["id"]
    body = client.post(
        f"/reports/{rep_id}/notice-check",
        headers=_auth(observer),
        json={"text_override": MATCHING_TEXT},
    ).json()
    assert body["result"] == "matched"
    assert body["notice_title"]
    assert body["source_url"] is None
    assert body["source_domain"] is None


def test_demo_notice_source_isolated_and_reset(
    step15_env: dict[str, object],  # noqa: F811
) -> None:
    client: TestClient = step15_env["client"]  # type: ignore[assignment]
    voter = _signup(client, "voter.dsrc@pollsentry.ng", "voter")
    observer = _signup(client, "obs.dsrc@pollsentry.ng", "observer")
    real_id = _submit_report(client, voter, _make_blank_no_face_jpeg())["id"]
    items = client.get("/demo/reports").json()["items"]
    demo_id = next(r["id"] for r in items if r["category"] == "vote_buying")

    check = client.get(f"/demo/reports/{demo_id}").json()["notice_check"]
    assert check["source_domain"] == "www.inecnigeria.org"
    assert check["audit_hash"]

    assert client.post(f"/demo/reports/{real_id}/notice-check").status_code == 404
    crossed = client.post(f"/reports/{demo_id}/notice-check", headers=_auth(observer))
    assert crossed.status_code == 404
    assert client.get(f"/reports/{real_id}").json()["notice_check"] is None

    assert client.post("/demo/reset").status_code == 200
    assert client.get(f"/demo/reports/{demo_id}").status_code == 404
    fresh = client.get("/demo/reports").json()["items"]
    fresh_id = next(r["id"] for r in fresh if r["category"] == "vote_buying")
    assert client.get(f"/demo/reports/{fresh_id}").json()["notice_check"]["source_domain"]

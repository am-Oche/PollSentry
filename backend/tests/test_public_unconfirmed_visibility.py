from fastapi.testclient import TestClient

from tests.test_incident_grouping import _signup, grouping_env  # noqa: F401


def test_unconfirmed_report_hidden_publicly_until_different_observer_confirms(
    grouping_env: tuple[TestClient, object],  # noqa: F811
) -> None:
    client, _ = grouping_env
    reporter_tok = _signup(client, "rep.hidden@pollsentry.ng", "voter")
    voter_tok = _signup(client, "voter.hidden@pollsentry.ng", "voter")
    observer_tok = _signup(client, "obs.hidden@pollsentry.ng", "observer")
    reporter = {"Authorization": f"Bearer {reporter_tok}"}
    voter = {"Authorization": f"Bearer {voter_tok}"}
    observer = {"Authorization": f"Bearer {observer_tok}"}

    created = client.post(
        "/reports",
        headers=reporter,
        data={
            "polling_unit_name": "Nyanya Market Square",
            "polling_unit_code": "FCT/AMAC/05/003",
            "latitude": "9.0275",
            "longitude": "7.5697",
            "what_happened": "Unconfirmed trouble near the market square gate.",
            "category": "violence_intimidation",
            "severity": "high",
        },
        files={
            "photo": ("scene.jpg", b"jpeg-bytes", "image/jpeg"),
            "voice": ("note.webm", b"voice-bytes", "audio/webm"),
        },
    )
    assert created.status_code == 201, created.text
    report_id = created.json()["report"]["id"]

    # Anonymous and voter/reporter roles: nothing public, even asking directly
    # for reported status, and no text/media leaks in the payload.
    for viewer in ({}, voter, reporter):
        for path in ("/incidents", "/incidents?status=reported", "/alerts"):
            res = client.get(path, headers=viewer)
            assert res.status_code == 200
            assert res.json()["total"] == 0
            assert "Unconfirmed trouble" not in res.text
            assert report_id not in res.text

    # Observer queue still sees it so a different observer can confirm it.
    observer_items = client.get("/incidents", headers=observer).json()["items"]
    assert len(observer_items) == 1
    assert observer_items[0]["status"] == "reported"
    assert observer_items[0]["danger_level"] == "Unconfirmed"

    # Reporter still follows their own report privately.
    own = client.get(f"/reports/{report_id}/status", headers=reporter)
    assert own.status_code == 200

    # After a different observer confirms, it becomes public.
    confirm = client.post(f"/reports/{report_id}/confirm", headers=observer)
    assert confirm.status_code == 200, confirm.text
    public_items = client.get("/incidents").json()["items"]
    assert len(public_items) == 1
    assert public_items[0]["status"] in ("confirmed", "alerted")
    assert public_items[0]["confirmed_count"] == 1
    assert "rep.hidden@pollsentry.ng" not in str(public_items)

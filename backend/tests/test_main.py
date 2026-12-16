from pathlib import Path

import yaml
from fastapi.testclient import TestClient


def test_health(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"ok": True}


def test_openapi_yaml_wired(client: TestClient) -> None:
    contract_path = Path(__file__).resolve().parents[2] / "openapi.yaml"
    assert contract_path.exists()
    contract = yaml.safe_load(contract_path.read_text(encoding="utf-8"))
    assert "/health" in contract["paths"]

    live_schema = client.get("/openapi.json").json()
    assert "/health" in live_schema["paths"]


def test_cors_allows_vercel_previews_and_vite_preview(client: TestClient) -> None:
    allowed_origins = [
        "https://pollsentry.vercel.app",
        "https://pollsentry-git-fix-cors-team.vercel.app",
        "https://poll-sentry-pr-42.vercel.app",
        "http://localhost:4173",
    ]
    for origin in allowed_origins:
        res = client.options(
            "/health",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "GET",
            },
        )
        assert res.status_code == 200
        assert res.headers.get("access-control-allow-origin") == origin
        assert res.headers.get("access-control-allow-credentials") == "true"

    blocked = client.options(
        "/health",
        headers={
            "Origin": "https://evil-pollsentry.example.com",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert blocked.headers.get("access-control-allow-origin") is None

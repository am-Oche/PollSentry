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

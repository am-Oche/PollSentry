from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Matches #/components/schemas/HealthResponse in openapi.yaml."""

    ok: bool = True

from typing import Any

from pydantic import BaseModel


class ErrorResponse(BaseModel):
    """Matches #/components/schemas/ErrorResponse in openapi.yaml."""

    code: str
    message: str
    details: dict[str, Any] | None = None


class ApiError(Exception):
    """Domain/HTTP error rendered as ErrorResponse JSON."""

    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        details: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details

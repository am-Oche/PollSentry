import logging
from collections.abc import AsyncGenerator
from pathlib import Path
from typing import Any

import uvicorn
from bh_fastapi_audit import AuditConfig, AuditMiddleware, ChainState, JsonlFileSink
from fastapi import FastAPI, Request
from fastapi.concurrency import asynccontextmanager
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded
from uvicorn.config import LOGGING_CONFIG

from app.api.main import api_router
from app.core.auth import get_supabase_client
from app.core.config import settings
from app.core.errors import ApiError, ErrorResponse
from app.core.rate_limit import limiter
from app.services.admin_sync import sync_first_admin
from app.utils import custom_generate_unique_id

logger = logging.getLogger("uvicorn")

OPENAPI_CONTRACT_PATH = Path(__file__).resolve().parents[2] / "openapi.yaml"


def _pollsentry_audit_action(request: Request) -> dict[str, Any] | None:
    """Map PollSentry API routes onto audit action names without logging media bytes."""
    path = request.url.path
    method = request.method.upper()
    if method == "POST" and path in ("/reports", "/demo/reports"):
        return {"type": "CREATE", "name": "REPORT_CREATED"}
    if method == "POST" and path.endswith("/confirm"):
        return {"type": "UPDATE", "name": "REPORT_CONFIRMED"}
    if method == "POST" and path.endswith("/match-confirm"):
        return {"type": "UPDATE", "name": "DUPLICATE_CONFIRMED"}
    if method == "POST" and path.endswith("/recheck"):
        return {"type": "UPDATE", "name": "REPORT_RECHECKED"}
    if method == "POST" and path.endswith("/correct"):
        return {"type": "UPDATE", "name": "REPORT_CORRECTED"}
    if method == "POST" and path.endswith("/reject"):
        return {"type": "UPDATE", "name": "REPORT_REJECTED"}
    if method == "POST" and path.endswith("/review-rejection"):
        return {"type": "UPDATE", "name": "REJECTION_REVIEWED"}
    if method == "POST" and path.endswith("/unblur-suspect"):
        return {"type": "UPDATE", "name": "SUSPECT_UNBLURRED"}
    if method == "PATCH" and path.endswith("/access"):
        return {"type": "UPDATE", "name": "OBSERVER_ACCESS_UPDATED"}
    if method == "PATCH" and path.endswith("/second-review"):
        return {"type": "UPDATE", "name": "SECOND_REVIEW_UPDATED"}
    if method == "POST" and path.endswith("/notice-check"):
        return {"type": "UPDATE", "name": "NOTICE_CHECKED"}
    if method == "POST" and path.endswith("/alert"):
        return {"type": "CREATE", "name": "ALERT_SENT"}
    if method == "POST" and path.endswith("/all-clear"):
        return {"type": "CREATE", "name": "ALL_CLEAR_SENT"}
    if method == "POST" and path.endswith("/witness"):
        return {"type": "UPDATE", "name": "WITNESS_TOGGLED"}
    if method == "POST" and path.endswith("/check-in"):
        return {"type": "CREATE", "name": "OBSERVER_CHECKED_IN"}
    if method == "POST" and path.endswith("/check-out"):
        return {"type": "UPDATE", "name": "OBSERVER_CHECKED_OUT"}
    if method == "GET" and path.endswith("/evidence-pack"):
        return {"type": "READ", "name": "EVIDENCE_EXPORTED"}
    return None


def create_audit_middleware_config() -> AuditConfig:
    return AuditConfig(
        service_name="pollsentry",
        service_environment=settings.ENVIRONMENT,
        service_version=settings.VERSION,
        enable_integrity=True,
        chain_state=ChainState(),
        emit_mode="sync",
        telemetry_enabled=False,
        excluded_paths=frozenset({"/health", "/openapi.json", "/docs", "/redoc"}),
        get_action=_pollsentry_audit_action,
    )


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:  # noqa ARG001
    """Application lifespan events."""
    try:
        logger.info("PollSentry backend lifespan start")
        await sync_first_admin(get_supabase_client)
        yield
    finally:
        logger.info("PollSentry backend lifespan exit")


app = FastAPI(
    lifespan=lifespan,
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    openapi_url="/openapi.json",
    generate_unique_id_function=custom_generate_unique_id,
)
app.state.limiter = limiter

audit_log_file = Path(settings.AUDIT_LOG_PATH)
audit_log_file.parent.mkdir(parents=True, exist_ok=True)
app.add_middleware(
    AuditMiddleware,
    sink=JsonlFileSink(audit_log_file),
    config=create_audit_middleware_config(),
)

if settings.all_cors_origins or settings.BACKEND_CORS_ORIGIN_REGEX:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.all_cors_origins,
        allow_origin_regex=settings.BACKEND_CORS_ORIGIN_REGEX or None,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )


@app.exception_handler(ApiError)
async def api_error_handler(request: Request, exc: ApiError) -> JSONResponse:  # noqa ARG001
    body = ErrorResponse(
        code=exc.code,
        message=exc.message,
        details=exc.details,
    )
    return JSONResponse(status_code=exc.status_code, content=body.model_dump())


@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(
    request: Request, exc: RateLimitExceeded  # noqa: ARG001
) -> JSONResponse:
    body = ErrorResponse(
        code="RATE_LIMIT_EXCEEDED",
        message="Too many requests. Please slow down.",
        details={"limit": str(exc.detail)},
    )
    return JSONResponse(status_code=429, content=body.model_dump())


@app.exception_handler(RequestValidationError)
async def validation_error_handler(
    request: Request, exc: RequestValidationError  # noqa ARG001
) -> JSONResponse:
    body = ErrorResponse(
        code="VALIDATION_ERROR",
        message="Request validation failed.",
        details={"errors": exc.errors()},
    )
    return JSONResponse(status_code=422, content=jsonable_encoder(body.model_dump()))


app.include_router(api_router, prefix=settings.API_V1_STR)


@app.get("/", tags=["root"])
async def read_root() -> dict[str, Any]:
    return {"service": settings.PROJECT_NAME, "ok": True, "health": "/health"}


def timestamp_log_config(uvicorn_log_config: dict[str, Any]) -> dict[str, Any]:
    """Configure timestamped Uvicorn logs."""
    datefmt = "%d-%m-%Y %H:%M:%S"
    formatters = uvicorn_log_config["formatters"]
    formatters["default"]["fmt"] = "%(levelprefix)s [%(asctime)s] %(message)s"
    formatters["access"]["fmt"] = (
        '%(levelprefix)s [%(asctime)s] %(client_addr)s - "%(request_line)s" %(status_code)s'
    )
    formatters["access"]["datefmt"] = datefmt
    formatters["default"]["datefmt"] = datefmt
    return uvicorn_log_config


if __name__ == "__main__":
    uvicorn.run(
        app, host="0.0.0.0", port=8000, log_config=timestamp_log_config(LOGGING_CONFIG)
    )

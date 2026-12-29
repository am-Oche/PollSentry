"""Persistent idempotency helpers for safe offline retries."""

import hashlib
import json
from typing import Annotated, Any
from uuid import UUID

from fastapi import Header
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from app.core.errors import ApiError
from app.models.tables import IdempotencyRecord

IdempotencyKeyHeader = Annotated[
    str | None,
    Header(alias="Idempotency-Key", max_length=128),
]


def normalize_idempotency_key(
    header_key: str | None,
    *,
    body_key: str | None = None,
) -> str | None:
    """Validate optional Idempotency-Key header / form value cleanly."""
    clean_header = header_key.strip() if header_key is not None else None
    clean_body = body_key.strip() if body_key is not None else None

    if header_key is not None and not clean_header:
        raise ApiError(
            422,
            "VALIDATION_ERROR",
            "Idempotency-Key header cannot be blank.",
        )
    if body_key is not None and not clean_body:
        raise ApiError(
            422,
            "VALIDATION_ERROR",
            "client_request_id cannot be blank.",
        )
    if clean_header and clean_body and clean_header != clean_body:
        raise ApiError(
            422,
            "VALIDATION_ERROR",
            "Idempotency-Key header and client_request_id must match when both are provided.",
        )
    resolved = clean_header or clean_body
    if resolved and len(resolved) > 128:
        raise ApiError(
            422,
            "VALIDATION_ERROR",
            "Idempotency key cannot exceed 128 characters.",
        )
    return resolved


def compute_request_hash(payload: Any) -> str:
    """Compute a stable SHA-256 fingerprint for an idempotent request payload."""
    canonical = json.dumps(
        jsonable_encoder(payload),
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=True,
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def _find_existing_record(
    session: Session,
    *,
    scope: str,
    actor_id: UUID,
    key: str,
) -> IdempotencyRecord | None:
    return session.exec(
        select(IdempotencyRecord).where(
            IdempotencyRecord.scope == scope,
            IdempotencyRecord.actor_id == actor_id,
            IdempotencyRecord.idempotency_key == key,
        )
    ).first()


def lookup_idempotent_replay(
    session: Session,
    *,
    scope: str,
    actor_id: UUID,
    key: str | None,
    request_hash: str,
) -> JSONResponse | None:
    """Return a cached JSONResponse if key matches, or raise 409 if payload differs."""
    if not key:
        return None
    existing = _find_existing_record(
        session, scope=scope, actor_id=actor_id, key=key
    )
    if existing is None:
        return None
    if existing.request_hash != request_hash:
        raise ApiError(
            409,
            "IDEMPOTENCY_KEY_CONFLICT",
            "This idempotency key was already used with a different request payload.",
        )
    return JSONResponse(
        status_code=existing.response_status,
        content=existing.response_body,
        headers={"X-Idempotent-Replay": "true"},
    )


def save_idempotent_response(
    session: Session,
    *,
    scope: str,
    actor_id: UUID,
    key: str | None,
    request_hash: str,
    status_code: int,
    response_model: Any,
    resource_id: UUID | None = None,
    is_demo: bool = False,
) -> Any:
    """Persist response JSON for offline retries and return original or winning replay."""
    if not key:
        return response_model

    encoded_body = jsonable_encoder(response_model)
    record = IdempotencyRecord(
        scope=scope,
        actor_id=actor_id,
        idempotency_key=key,
        request_hash=request_hash,
        response_status=status_code,
        response_body=encoded_body,
        resource_id=resource_id,
        is_demo=is_demo,
    )
    session.add(record)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        winner = _find_existing_record(
            session, scope=scope, actor_id=actor_id, key=key
        )
        if winner is None:
            raise
        if winner.request_hash != request_hash:
            raise ApiError(
                409,
                "IDEMPOTENCY_KEY_CONFLICT",
                "This idempotency key was already used with a different request payload.",
            )
        return JSONResponse(
            status_code=winner.response_status,
            content=winner.response_body,
            headers={"X-Idempotent-Replay": "true"},
        )
    return response_model

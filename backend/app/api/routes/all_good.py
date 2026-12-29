from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.deps import SessionDep
from app.core.auth import require_roles
from app.schemas.auth import UserOut
from app.schemas.polling_units import AllGoodRequest, AllGoodResponse
from app.services.all_good import record_all_good
from app.services.idempotency import IdempotencyKeyHeader, normalize_idempotency_key

router = APIRouter(prefix="/all-good", tags=["All Good Here"])

VoterOrObserver = Annotated[UserOut, Depends(require_roles("voter", "observer"))]


@router.post("", status_code=201, response_model=AllGoodResponse)
async def tap_all_good(
    payload: AllGoodRequest,
    session: SessionDep,
    current_user: VoterOrObserver,
    idempotency_key: IdempotencyKeyHeader = None,
) -> AllGoodResponse:
    """Say voting looks fine and how long the queue is. Never triggers an alert."""
    resolved_key = normalize_idempotency_key(idempotency_key)
    return record_all_good(
        session,
        current_user=current_user,
        payload=payload,
        is_demo=False,
        idempotency_key=resolved_key,
    )

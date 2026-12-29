from uuid import UUID

from fastapi import APIRouter

from app.api.deps import OptionalUser, SessionDep
from app.schemas.reports import (
    IncidentListResponse,
    ProblemCategory,
    ReportStatus,
    Severity,
)
from app.services.incidents import group_reports_into_incidents

router = APIRouter(prefix="/incidents", tags=["Reports"])


@router.get("", response_model=IncidentListResponse)
async def list_incidents(
    session: SessionDep,
    current_user: OptionalUser = None,
    status: ReportStatus | None = None,
    severity: Severity | None = None,
    category: ProblemCategory | None = None,
    lga: str | None = None,
    polling_unit_code: str | None = None,
    needs_recheck: bool | None = None,
    stale_only: bool = False,
) -> IncidentListResponse:
    """List reports grouped into incidents by polling unit + category + close time window."""
    include_original = bool(
        current_user and current_user.role in ("observer", "admin")
    )
    viewer_id = UUID(current_user.id) if current_user else None
    items, _ = group_reports_into_incidents(
        session,
        is_demo=False,
        viewer_id=viewer_id,
        include_original=include_original,
        status=status,
        severity=severity,
        category=category,
        lga=lga,
        polling_unit_code=polling_unit_code,
        needs_recheck=needs_recheck,
        stale_only=stale_only,
    )
    return IncidentListResponse(items=items, total=len(items))

from fastapi import APIRouter

from app.api.deps import AdminUser, SessionDep
from app.api.routes.reports import query_filtered_reports
from app.schemas.reports import (
    AdminReportListResponse,
    ProblemCategory,
    ReportStatus,
    Severity,
)

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/reports", response_model=AdminReportListResponse)
async def admin_list_reports(
    session: SessionDep,
    current_user: AdminUser,  # noqa: ARG001
    status: ReportStatus | None = None,
    severity: Severity | None = None,
    category: ProblemCategory | None = None,
    lga: str | None = None,
    polling_unit_code: str | None = None,
) -> AdminReportListResponse:
    """Admin-only report listing with filters and status counts (PollSentry team only)."""
    items = query_filtered_reports(
        session,
        status=status,
        severity=severity,
        category=category,
        lga=lga,
        polling_unit_code=polling_unit_code,
    )
    status_counts = {"reported": 0, "confirmed": 0, "alerted": 0, "rejected": 0}
    for item in items:
        status_counts[item.status] = status_counts.get(item.status, 0) + 1
    return AdminReportListResponse(
        items=items,
        total=len(items),
        status_counts=status_counts,
    )

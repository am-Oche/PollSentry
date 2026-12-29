from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, File, Form, Query, Request, UploadFile

from app.api.deps import SessionDep
from app.api.routes.alerts import build_alert_receipt, build_public_alert_feed
from app.api.routes.observer_checkins import (
    check_in_observer_record,
    check_out_observer_record,
    get_observer_checkin_status,
)
from app.api.routes.polling_units import query_polling_units_with_presence
from app.api.routes.reports import (
    build_duplicate_candidates,
    build_photo_verify,
    build_report_detail,
    confirm_report_record,
    correct_report_record,
    create_alert_record,
    create_all_clear_record,
    create_report_record,
    match_confirm_report_record,
    query_filtered_reports,
    recheck_report_record,
    reject_report_record,
    run_notice_check_record,
    toggle_report_witness_record,
)
from app.core.errors import ApiError
from app.core.rate_limit import limiter
from app.models.tables import Report
from app.schemas.polling_units import (
    AllGoodRequest,
    AllGoodResponse,
    ObserverCheckInRecordOut,
    ObserverCheckInRequest,
    ObserverCheckInStatusResponse,
    PollingUnitListResponse,
)
from app.schemas.reports import (
    AlertListResponse,
    AlertReceiptResponse,
    AlertRecordOut,
    AllClearRecordOut,
    ConfirmReportRequest,
    ConfirmReportResponse,
    CorrectionOut,
    CorrectionRequest,
    CreateAlertRequest,
    CreateReportResponse,
    DemoResetResponse,
    DuplicateListResponse,
    IncidentListResponse,
    MatchConfirmRequest,
    MatchConfirmResponse,
    MyReportStatusOut,
    NoticeCheckOut,
    NoticeCheckRequest,
    PhotoVerifyOut,
    ProblemCategory,
    RecheckOut,
    RecheckRequest,
    RejectReportRequest,
    RejectReportResponse,
    ReportDetail,
    ReportListResponse,
    ReportStatus,
    Severity,
    WithdrawReportRequest,
    WithdrawReportResponse,
    WitnessToggleResponse,
)
from app.services.all_good import record_all_good
from app.services.demo import (
    DEMO_OBSERVER_USER,
    DEMO_VOTER_ID,
    DEMO_VOTER_USER,
    ensure_demo_seeded,
    ensure_demo_users,
    reset_demo_data,
)
from app.services.follow import build_status_view
from app.services.idempotency import IdempotencyKeyHeader, normalize_idempotency_key
from app.services.incidents import group_reports_into_incidents
from app.services.storage import StorageDep
from app.services.withdraw import withdraw_by_code

router = APIRouter(prefix="/demo", tags=["Demo Mode"])


@router.post("/reset", response_model=DemoResetResponse)
async def reset_demo(session: SessionDep) -> DemoResetResponse:
    """Clear active demo reports and restore the seeded demo dataset (no login required)."""
    counts = reset_demo_data(session)
    return DemoResetResponse(
        ok=True,
        reports_seeded=counts["reports_seeded"],
        alerts_seeded=counts["alerts_seeded"],
        demo_voter=DEMO_VOTER_USER,
        demo_observer=DEMO_OBSERVER_USER,
    )


@router.get("/reports", response_model=ReportListResponse)
async def list_demo_reports(
    session: SessionDep,
    status: ReportStatus | None = None,
    severity: Severity | None = None,
    category: ProblemCategory | None = None,
    lga: str | None = None,
    polling_unit_code: str | None = None,
    needs_recheck: bool | None = None,
    stale_only: bool = False,
) -> ReportListResponse:
    """List active demo-only reports (never mixed with real election reports)."""
    ensure_demo_seeded(session)
    items = query_filtered_reports(
        session,
        status=status,
        severity=severity,
        category=category,
        lga=lga,
        polling_unit_code=polling_unit_code,
        include_original=False,
        is_demo=True,
        viewer_id=DEMO_VOTER_ID,
        needs_recheck=needs_recheck,
        stale_only=stale_only,
    )
    return ReportListResponse(items=items, total=len(items))


@router.post("/reports", status_code=201, response_model=CreateReportResponse)
async def create_demo_report(
    session: SessionDep,
    storage: StorageDep,
    polling_unit_name: Annotated[str, Form()],
    polling_unit_code: Annotated[str, Form()],
    latitude: Annotated[float, Form()],
    longitude: Annotated[float, Form()],
    what_happened: Annotated[str, Form(min_length=5)],
    category: Annotated[ProblemCategory, Form()],
    severity: Annotated[Severity, Form()],
    photo: Annotated[UploadFile | None, File()] = None,
    video: Annotated[UploadFile | None, File()] = None,
    voice: Annotated[UploadFile | None, File()] = None,
    is_anonymous: Annotated[bool, Form()] = False,
    client_request_id: Annotated[str | None, Form()] = None,
    idempotency_key: IdempotencyKeyHeader = None,
) -> CreateReportResponse:
    """Create a report marked is_demo=true as the Demo Voter (no login required)."""
    resolved_key = normalize_idempotency_key(idempotency_key, body_key=client_request_id)
    ensure_demo_seeded(session)
    ensure_demo_users(session)
    return await create_report_record(
        session,
        current_user=DEMO_VOTER_USER,
        storage=storage,
        polling_unit_name=polling_unit_name,
        polling_unit_code=polling_unit_code,
        latitude=latitude,
        longitude=longitude,
        what_happened=what_happened,
        category=category,
        severity=severity,
        photo=photo,
        video=video,
        voice=voice,
        is_anonymous=is_anonymous,
        is_demo=True,
        idempotency_key=resolved_key,
    )


@router.post("/reports/withdraw", response_model=WithdrawReportResponse)
@limiter.limit("10/minute")
async def withdraw_demo_report(
    request: Request,  # noqa: ARG001
    payload: WithdrawReportRequest,
    session: SessionDep,
) -> WithdrawReportResponse:
    """Withdraw an unconfirmed demo report with its private code (demo rows only)."""
    return withdraw_by_code(session, payload.code, is_demo=True)


@router.get("/reports/{id}", response_model=ReportDetail)
async def get_demo_report(id: UUID, session: SessionDep) -> ReportDetail:
    """Get detail for a single active demo report."""
    ensure_demo_seeded(session)
    return build_report_detail(
        id,
        session,
        include_original=False,
        require_demo=True,
        viewer_id=DEMO_VOTER_ID,
    )


@router.get("/reports/{id}/status", response_model=MyReportStatusOut)
async def get_demo_my_report_status(
    id: UUID,
    session: SessionDep,
    lang: str = "pcm",
) -> MyReportStatusOut:
    """Follow an active demo report's status (demo rows only, no login required).

    Isolated from real reports: cleared by POST /demo/reset.
    """
    ensure_demo_seeded(session)
    report = session.get(Report, id)
    if not report or not report.is_demo or report.demo_cleared_at is not None:
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")
    return build_status_view(session, report, lang)


@router.get("/reports/{id}/photo-verify", response_model=PhotoVerifyOut)
async def get_demo_photo_verify(id: UUID, session: SessionDep) -> PhotoVerifyOut:
    """Show stored photo facts for an active demo report (demo rows only)."""
    ensure_demo_seeded(session)
    return build_photo_verify(id, session, require_demo=True)


@router.post("/reports/{id}/witness", response_model=WitnessToggleResponse)
@limiter.limit("30/minute")
async def toggle_demo_report_witness(
    request: Request,  # noqa: ARG001
    id: UUID,
    session: SessionDep,
) -> WitnessToggleResponse:
    """Toggle 'I saw it too' on an active demo report (no login required, isolated from real)."""
    ensure_demo_seeded(session)
    ensure_demo_users(session)
    return toggle_report_witness_record(
        id,
        session,
        current_user=DEMO_VOTER_USER,
        require_demo=True,
    )


@router.post("/reports/{id}/confirm", response_model=ConfirmReportResponse)
async def confirm_demo_report(
    id: UUID,
    session: SessionDep,
    payload: ConfirmReportRequest | None = None,
    idempotency_key: IdempotencyKeyHeader = None,
) -> ConfirmReportResponse:
    """Confirm a demo report as the Demo Observer (enforces confirmer != reporter)."""
    resolved_key = normalize_idempotency_key(idempotency_key)
    ensure_demo_users(session)
    return confirm_report_record(
        id,
        session,
        current_user=DEMO_OBSERVER_USER,
        payload=payload,
        require_demo=True,
        idempotency_key=resolved_key,
    )


@router.get("/reports/{id}/duplicates", response_model=DuplicateListResponse)
async def list_demo_report_duplicates(
    id: UUID,
    session: SessionDep,
) -> DuplicateListResponse:
    """List duplicate sibling demo reports in the same unit + category window."""
    ensure_demo_seeded(session)
    return build_duplicate_candidates(
        id, session, current_user=DEMO_OBSERVER_USER, require_demo=True
    )


@router.post("/reports/{id}/match-confirm", response_model=MatchConfirmResponse)
async def match_confirm_demo_report(
    id: UUID,
    session: SessionDep,
    payload: MatchConfirmRequest | None = None,
    idempotency_key: IdempotencyKeyHeader = None,
) -> MatchConfirmResponse:
    """Confirm a demo report and link eligible unconfirmed duplicates as Demo Observer."""
    resolved_key = normalize_idempotency_key(idempotency_key)
    ensure_demo_users(session)
    return match_confirm_report_record(
        id,
        session,
        current_user=DEMO_OBSERVER_USER,
        payload=payload,
        require_demo=True,
        idempotency_key=resolved_key,
    )


@router.post("/reports/{id}/recheck", response_model=RecheckOut)
async def recheck_demo_report(
    id: UUID,
    payload: RecheckRequest,
    session: SessionDep,
    idempotency_key: IdempotencyKeyHeader = None,
) -> RecheckOut:
    """Record a Demo Observer site recheck (resets freshness timer; never auto-confirms)."""
    resolved_key = normalize_idempotency_key(idempotency_key)
    ensure_demo_users(session)
    return recheck_report_record(
        id,
        payload,
        session,
        current_user=DEMO_OBSERVER_USER,
        require_demo=True,
        idempotency_key=resolved_key,
    )


@router.post("/reports/{id}/correct", response_model=CorrectionOut)
async def correct_demo_report(
    id: UUID,
    payload: CorrectionRequest,
    session: SessionDep,
    idempotency_key: IdempotencyKeyHeader = None,
) -> CorrectionOut:
    """Correct factual fields on a demo report/alert as Demo Observer."""
    resolved_key = normalize_idempotency_key(idempotency_key)
    ensure_demo_users(session)
    return correct_report_record(
        id,
        payload,
        session,
        current_user=DEMO_OBSERVER_USER,
        require_demo=True,
        idempotency_key=resolved_key,
    )


@router.post("/reports/{id}/reject", response_model=RejectReportResponse)
async def reject_demo_report(
    id: UUID,
    payload: RejectReportRequest,
    session: SessionDep,
) -> RejectReportResponse:
    """Reject a demo report as the Demo Observer (enforces rejector != reporter)."""
    ensure_demo_users(session)
    return reject_report_record(
        id,
        payload,
        session,
        current_user=DEMO_OBSERVER_USER,
        require_demo=True,
    )


@router.post("/reports/{id}/notice-check", response_model=NoticeCheckOut)
async def run_demo_notice_check(
    id: UUID,
    session: SessionDep,
    payload: NoticeCheckRequest | None = None,
    idempotency_key: IdempotencyKeyHeader = None,
) -> NoticeCheckOut:
    """Run Notice Checker on a demo report as the Demo Observer."""
    resolved_key = normalize_idempotency_key(idempotency_key)
    ensure_demo_users(session)
    return run_notice_check_record(
        id,
        session,
        current_user=DEMO_OBSERVER_USER,
        payload=payload,
        require_demo=True,
        idempotency_key=resolved_key,
    )


@router.post("/reports/{id}/alert", status_code=201, response_model=AlertRecordOut)
async def create_demo_alert(
    id: UUID,
    session: SessionDep,
    payload: CreateAlertRequest | None = None,
    idempotency_key: IdempotencyKeyHeader = None,
) -> AlertRecordOut:
    """Publish a calm demo alert ONLY if confirmed and notice-checked."""
    resolved_key = normalize_idempotency_key(idempotency_key)
    ensure_demo_users(session)
    return create_alert_record(
        id,
        session,
        current_user=DEMO_OBSERVER_USER,
        payload=payload,
        require_demo=True,
        idempotency_key=resolved_key,
    )


@router.post("/reports/{id}/all-clear", status_code=201, response_model=AllClearRecordOut)
async def create_demo_all_clear(
    id: UUID,
    session: SessionDep,
    idempotency_key: IdempotencyKeyHeader = None,
) -> AllClearRecordOut:
    """Publish a calm demo All-Clear ONLY after Alert and by a different demo observer."""
    resolved_key = normalize_idempotency_key(idempotency_key)
    ensure_demo_users(session)
    return create_all_clear_record(
        id,
        session,
        current_user=DEMO_OBSERVER_USER,
        require_demo=True,
        idempotency_key=resolved_key,
    )


@router.get("/alerts", response_model=AlertListResponse)
async def list_demo_alerts(
    session: SessionDep,
    lang: str = "pcm",
    lga: str | None = None,
    polling_unit_code: str | None = None,
) -> AlertListResponse:
    """Public demo alerts + All-Clears in requested language (never mixed with real alerts)."""
    ensure_demo_seeded(session)
    return build_public_alert_feed(
        session,
        lang=lang,
        lga=lga,
        polling_unit_code=polling_unit_code,
        is_demo=True,
        viewer_id=DEMO_VOTER_ID,
    )


@router.get("/alerts/{id}/receipt", response_model=AlertReceiptResponse)
async def get_demo_alert_receipt(
    id: UUID,
    session: SessionDep,
    lang: str = "pcm",
) -> AlertReceiptResponse:
    """Return tamper-evident 'why this demo alert was published' receipt."""
    ensure_demo_seeded(session)
    return build_alert_receipt(
        session, alert_or_report_id=id, lang=lang, is_demo=True
    )


@router.get("/polling-units", response_model=PollingUnitListResponse)
async def list_demo_polling_units(
    session: SessionDep,
    q: str | None = None,
    lat: float | None = None,
    lng: float | None = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
) -> PollingUnitListResponse:
    """List seeded polling units with demo observer presence only."""
    ensure_demo_seeded(session)
    return query_polling_units_with_presence(
        session, q=q, lat=lat, lng=lng, limit=limit, is_demo=True
    )


@router.post("/all-good", status_code=201, response_model=AllGoodResponse)
async def demo_tap_all_good(
    payload: AllGoodRequest,
    session: SessionDep,
    idempotency_key: IdempotencyKeyHeader = None,
) -> AllGoodResponse:
    """Tap 'All good here' as the demo voter (demo rows only, cleared by Reset Demo)."""
    resolved_key = normalize_idempotency_key(idempotency_key)
    ensure_demo_seeded(session)
    ensure_demo_users(session)
    return record_all_good(
        session,
        current_user=DEMO_VOTER_USER,
        payload=payload,
        is_demo=True,
        idempotency_key=resolved_key,
    )


@router.post(
    "/observer-checkins/check-in",
    status_code=201,
    response_model=ObserverCheckInRecordOut,
)
async def demo_observer_check_in(
    payload: ObserverCheckInRequest,
    session: SessionDep,
) -> ObserverCheckInRecordOut:
    """Check in as the seeded demo observer (no login required)."""
    ensure_demo_seeded(session)
    ensure_demo_users(session)
    return check_in_observer_record(
        session, current_user=DEMO_OBSERVER_USER, payload=payload, is_demo=True
    )


@router.post("/observer-checkins/check-out", response_model=ObserverCheckInRecordOut)
async def demo_observer_check_out(session: SessionDep) -> ObserverCheckInRecordOut:
    """Check out the seeded demo observer (history kept)."""
    ensure_demo_seeded(session)
    ensure_demo_users(session)
    return check_out_observer_record(
        session, current_user=DEMO_OBSERVER_USER, is_demo=True
    )


@router.get("/observer-checkins/me", response_model=ObserverCheckInStatusResponse)
async def demo_observer_checkin_me(
    session: SessionDep,
) -> ObserverCheckInStatusResponse:
    """Get seeded demo observer's active check-in and history."""
    ensure_demo_seeded(session)
    ensure_demo_users(session)
    return get_observer_checkin_status(
        session, current_user=DEMO_OBSERVER_USER, is_demo=True
    )


@router.get("/incidents", response_model=IncidentListResponse)
async def list_demo_incidents(
    session: SessionDep,
    status: ReportStatus | None = None,
    severity: Severity | None = None,
    category: ProblemCategory | None = None,
    lga: str | None = None,
    polling_unit_code: str | None = None,
    needs_recheck: bool | None = None,
    stale_only: bool = False,
) -> IncidentListResponse:
    """List active demo reports grouped into incidents (never mixed with real incidents)."""
    ensure_demo_seeded(session)
    items, _ = group_reports_into_incidents(
        session,
        is_demo=True,
        viewer_id=DEMO_VOTER_ID,
        include_original=False,
        status=status,
        severity=severity,
        category=category,
        lga=lga,
        polling_unit_code=polling_unit_code,
        needs_recheck=needs_recheck,
        stale_only=stale_only,
    )
    return IncidentListResponse(items=items, total=len(items))

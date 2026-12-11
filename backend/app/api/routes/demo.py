from typing import Annotated, cast
from uuid import UUID

from fastapi import APIRouter, File, Form, UploadFile
from sqlmodel import col, select

from app.api.deps import SessionDep
from app.api.routes.alerts import SUPPORTED_ALERT_LANGS, _TEXT_FIELD_BY_LANG
from app.api.routes.reports import (
    build_report_detail,
    confirm_report_record,
    create_alert_record,
    create_report_record,
    query_filtered_reports,
    reject_report_record,
    run_notice_check_record,
)
from app.core.errors import ApiError
from app.models.tables import Alert, Report
from app.schemas.reports import (
    AlertLang,
    AlertListResponse,
    AlertRecordOut,
    ConfirmReportRequest,
    ConfirmReportResponse,
    CreateAlertRequest,
    CreateReportResponse,
    DemoResetResponse,
    NoticeCheckOut,
    NoticeCheckRequest,
    ProblemCategory,
    PublicAlert,
    RejectReportRequest,
    RejectReportResponse,
    ReportDetail,
    ReportListResponse,
    ReportStatus,
    Severity,
)
from app.services.demo import (
    DEMO_OBSERVER_USER,
    DEMO_VOTER_USER,
    ensure_demo_seeded,
    ensure_demo_users,
    reset_demo_data,
)
from app.services.storage import StorageDep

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
        include_original=True,
        is_demo=True,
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
) -> CreateReportResponse:
    """Create a report marked is_demo=true as the Demo Voter (no login required)."""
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
        is_demo=True,
    )


@router.get("/reports/{id}", response_model=ReportDetail)
async def get_demo_report(id: UUID, session: SessionDep) -> ReportDetail:
    """Get detail for a single active demo report."""
    ensure_demo_seeded(session)
    return build_report_detail(
        id, session, include_original=True, require_demo=True
    )


@router.post("/reports/{id}/confirm", response_model=ConfirmReportResponse)
async def confirm_demo_report(
    id: UUID,
    session: SessionDep,
    payload: ConfirmReportRequest | None = None,
) -> ConfirmReportResponse:
    """Confirm a demo report as the Demo Observer (enforces confirmer != reporter)."""
    ensure_demo_users(session)
    return confirm_report_record(
        id,
        session,
        current_user=DEMO_OBSERVER_USER,
        payload=payload,
        require_demo=True,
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
) -> NoticeCheckOut:
    """Run Notice Checker on a demo report as the Demo Observer."""
    ensure_demo_users(session)
    return run_notice_check_record(
        id,
        session,
        current_user=DEMO_OBSERVER_USER,
        payload=payload,
        require_demo=True,
    )


@router.post("/reports/{id}/alert", status_code=201, response_model=AlertRecordOut)
async def create_demo_alert(
    id: UUID,
    session: SessionDep,
    payload: CreateAlertRequest | None = None,
) -> AlertRecordOut:
    """Publish a calm demo alert ONLY if confirmed and notice-checked."""
    ensure_demo_users(session)
    return create_alert_record(
        id,
        session,
        current_user=DEMO_OBSERVER_USER,
        payload=payload,
        require_demo=True,
    )


@router.get("/alerts", response_model=AlertListResponse)
async def list_demo_alerts(
    session: SessionDep,
    lang: str = "pcm",
    lga: str | None = None,
    polling_unit_code: str | None = None,
) -> AlertListResponse:
    """Public demo alerts in requested language (never mixed with real alerts)."""
    if lang not in SUPPORTED_ALERT_LANGS:
        raise ApiError(
            422,
            "UNSUPPORTED_LANGUAGE",
            f"Supported languages are: {', '.join(SUPPORTED_ALERT_LANGS)}.",
        )

    ensure_demo_seeded(session)
    typed_lang = cast(AlertLang, lang)
    text_attr = _TEXT_FIELD_BY_LANG[typed_lang]

    stmt = (
        select(Alert, Report)
        .join(Report, col(Alert.report_id) == col(Report.id))
        .where(
            col(Report.is_demo).is_(True),
            col(Report.demo_cleared_at).is_(None),
        )
        .order_by(col(Alert.created_at).desc())
    )
    if lga:
        stmt = stmt.where(col(Report.lga).ilike(lga.strip()))
    if polling_unit_code:
        stmt = stmt.where(Report.polling_unit_code == polling_unit_code.strip())

    rows = session.exec(stmt).all()
    items = [
        PublicAlert(
            id=alert.id,
            report_id=alert.report_id,
            polling_unit_name=report.polling_unit_name,
            polling_unit_code=report.polling_unit_code,
            lga=report.lga,
            state=report.state,
            category=cast(ProblemCategory, report.category),
            severity=cast(Severity, report.severity),
            lang=typed_lang,
            text=str(getattr(alert, text_attr)),
            audio_url=(alert.audio_urls or {}).get(typed_lang),
            photo_url=report.photo_blurred_url,
            unblurred_face_index=report.unblurred_face_index,
            suspect_label="alleged" if report.unblurred_face_index is not None else None,
            created_at=alert.created_at,
        )
        for alert, report in rows
    ]
    return AlertListResponse(items=items, total=len(items), lang=typed_lang)

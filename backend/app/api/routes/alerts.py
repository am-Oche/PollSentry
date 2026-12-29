from typing import cast
from uuid import UUID

from fastapi import APIRouter
from sqlmodel import col, select

from app.api.deps import OptionalUser, SessionDep
from app.core.errors import ApiError
from app.models.tables import Alert, AllClear, AuditLog, Notice, NoticeCheck, Report
from app.schemas.reports import (
    AlertLang,
    AlertListResponse,
    AlertReceiptResponse,
    DangerLevel,
    FreshnessStatus,
    NoticeCheckStatus,
    ProblemCategory,
    PublicAlert,
    Severity,
)
from app.services.freshness import compute_freshness, latest_activity_timestamp
from app.services.incidents import (
    compute_danger_level,
    group_reports_into_incidents,
)
from app.services.notice_checker import recorded_source
from app.services.why_alert import build_why_alert_receipt

router = APIRouter(prefix="/alerts", tags=["Alerts"])

SUPPORTED_ALERT_LANGS: tuple[AlertLang, ...] = ("pcm", "ha", "yo", "ig", "en")

_TEXT_FIELD_BY_LANG: dict[AlertLang, str] = {
    "pcm": "pidgin_text",
    "ha": "hausa_text",
    "yo": "yoruba_text",
    "ig": "igbo_text",
    "en": "english_text",
}


def build_public_alert_feed(
    session: SessionDep,
    *,
    lang: str = "pcm",
    lga: str | None = None,
    polling_unit_code: str | None = None,
    is_demo: bool = False,
    viewer_id: UUID | None = None,
) -> AlertListResponse:
    """Build public feed of danger Alerts + All-Clear notices (strictly isolated by is_demo)."""
    if lang not in SUPPORTED_ALERT_LANGS:
        raise ApiError(
            422,
            "UNSUPPORTED_LANGUAGE",
            f"Supported languages are: {', '.join(SUPPORTED_ALERT_LANGS)}.",
        )

    typed_lang = cast(AlertLang, lang)
    text_attr = _TEXT_FIELD_BY_LANG[typed_lang]

    alert_stmt = (
        select(Alert, Report)
        .join(Report, col(Alert.report_id) == col(Report.id))
        .where(col(Report.is_demo).is_(is_demo))
    )
    all_clear_stmt = (
        select(AllClear, Report)
        .join(Report, col(AllClear.report_id) == col(Report.id))
        .where(col(Report.is_demo).is_(is_demo))
    )

    if is_demo:
        alert_stmt = alert_stmt.where(col(Report.demo_cleared_at).is_(None))
        all_clear_stmt = all_clear_stmt.where(col(Report.demo_cleared_at).is_(None))

    if lga:
        cleaned_lga = lga.strip()
        alert_stmt = alert_stmt.where(col(Report.lga).ilike(cleaned_lga))
        all_clear_stmt = all_clear_stmt.where(col(Report.lga).ilike(cleaned_lga))
    if polling_unit_code:
        cleaned_pu = polling_unit_code.strip()
        alert_stmt = alert_stmt.where(Report.polling_unit_code == cleaned_pu)
        all_clear_stmt = all_clear_stmt.where(Report.polling_unit_code == cleaned_pu)

    alert_rows = session.exec(alert_stmt).all()
    all_clear_rows = session.exec(all_clear_stmt).all()

    report_ids = list(
        {report.id for _, report in alert_rows}
        | {report.id for _, report in all_clear_rows}
    )
    latest_alert_audit: dict[UUID, str] = {}
    if report_ids:
        for entry in session.exec(
            select(AuditLog)
            .where(
                col(AuditLog.report_id).in_(report_ids),
                col(AuditLog.action).in_(["ALERT_SENT", "ALL_CLEAR_SENT"]),
            )
            .order_by(col(AuditLog.created_at).asc())
        ).all():
            if entry.report_id is not None:
                latest_alert_audit[entry.report_id] = entry.hash

    _, report_to_incident = group_reports_into_incidents(
        session,
        is_demo=is_demo,
        viewer_id=viewer_id,
        lga=lga,
        polling_unit_code=polling_unit_code,
    )

    # Collapse duplicate Alerts or All-Clears belonging to the same grouped incident
    grouped_entries: dict[tuple[str, str], tuple[int, PublicAlert]] = {}

    for alert, report in alert_rows:
        inc = report_to_incident.get(report.id)
        group_id = inc.incident_key if inc else str(alert.report_id)
        dedup_key = ("alert", group_id)
        ts = alert.created_at
        report_count = inc.report_count if inc else 1
        confirmed_count = inc.confirmed_count if inc else 1
        danger_level: DangerLevel = (
            inc.danger_level if inc else compute_danger_level(1)
        )
        reported_at = inc.first_reported_at if inc else report.created_at
        confirmed_at = inc.confirmed_at if inc else None
        all_clear_at = inc.all_clear_at if inc else None
        freshness_status: FreshnessStatus = (
            inc.freshness_status if inc else "fresh"
        )
        age_minutes = inc.age_minutes if inc else 0
        is_stale = inc.is_stale if inc else False
        needs_recheck = inc.needs_recheck if inc else False
        recheck_count = inc.recheck_count if inc else report.recheck_count
        correction_count = inc.correction_count if inc else report.correction_count

        why_receipt = build_why_alert_receipt(
            lang=typed_lang,
            polling_unit_name=report.polling_unit_name,
            report_count=report_count,
            confirmed_count=confirmed_count,
            independent_confirmers_count=(
                inc.independent_confirmers_count if inc else confirmed_count
            ),
            witness_count=inc.witness_count if inc else 0,
            danger_level=danger_level,
            notice_check_status=(
                inc.notice_check_status if inc else "not_run"
            ),
            notice_title=inc.notice_title if inc else None,
            notice_source_url=inc.notice_source_url if inc else None,
            notice_source_domain=inc.notice_source_domain if inc else None,
            notice_checked_at=inc.notice_checked_at if inc else None,
            photo_sha256=inc.photo_sha256 if inc else report.photo_sha256,
            photo_count=inc.photo_count if inc else (1 if report.photo_sha256 else 0),
            reported_at=reported_at,
            confirmed_at=confirmed_at,
            alerted_at=ts,
            all_clear_at=all_clear_at,
            audit_hash=latest_alert_audit.get(alert.report_id),
            recheck_count=recheck_count,
            last_rechecked_at=inc.last_rechecked_at if inc else report.last_rechecked_at,
            freshness_status=freshness_status,
            age_minutes=age_minutes,
            is_stale=is_stale,
            needs_recheck=needs_recheck,
            correction_count=correction_count,
            last_corrected_at=inc.last_corrected_at if inc else report.last_corrected_at,
            last_correction_reason=(
                inc.last_correction_reason if inc else report.last_correction_reason
            ),
        )
        candidate = PublicAlert(
            id=alert.id,
            report_id=alert.report_id,
            polling_unit_name=report.polling_unit_name,
            polling_unit_code=report.polling_unit_code,
            lga=report.lga,
            state=report.state,
            category=cast(ProblemCategory, report.category),
            severity=inc.severity if inc else cast(Severity, report.severity),
            alert_type="alert",
            lang=typed_lang,
            text=str(getattr(alert, text_attr)),
            audio_url=(alert.audio_urls or {}).get(typed_lang),
            photo_url=report.photo_blurred_url,
            unblurred_face_index=report.unblurred_face_index,
            suspect_label="alleged" if report.unblurred_face_index is not None else None,
            witness_count=inc.witness_count if inc else 0,
            witnessed_by_me=inc.witnessed_by_me if inc else False,
            report_count=report_count,
            confirmed_count=confirmed_count,
            danger_level=danger_level,
            reported_at=reported_at,
            confirmed_at=confirmed_at,
            alerted_at=ts,
            all_clear_at=all_clear_at,
            freshness_status=freshness_status,
            age_minutes=age_minutes,
            is_stale=is_stale,
            needs_recheck=needs_recheck,
            recheck_count=recheck_count,
            correction_count=correction_count,
            why_alert=why_receipt,
            created_at=ts,
        )
        prev = grouped_entries.get(dedup_key)
        if prev is None or ts.timestamp() >= prev[0]:
            grouped_entries[dedup_key] = (int(ts.timestamp()), candidate)

    for ac, report in all_clear_rows:
        inc = report_to_incident.get(report.id)
        group_id = inc.incident_key if inc else str(ac.report_id)
        dedup_key = ("all_clear", group_id)
        ts = ac.created_at
        report_count = inc.report_count if inc else 1
        confirmed_count = inc.confirmed_count if inc else 1
        danger_level = inc.danger_level if inc else compute_danger_level(1)
        reported_at = inc.first_reported_at if inc else report.created_at
        confirmed_at = inc.confirmed_at if inc else None
        alerted_at = (inc.alerted_at if inc and inc.alerted_at else ts)
        freshness_status = inc.freshness_status if inc else "resolved"
        age_minutes = inc.age_minutes if inc else 0
        is_stale = inc.is_stale if inc else False
        needs_recheck = inc.needs_recheck if inc else False
        recheck_count = inc.recheck_count if inc else report.recheck_count
        correction_count = inc.correction_count if inc else report.correction_count
        why_receipt = build_why_alert_receipt(
            lang=typed_lang,
            polling_unit_name=report.polling_unit_name,
            report_count=report_count,
            confirmed_count=confirmed_count,
            independent_confirmers_count=(
                inc.independent_confirmers_count if inc else confirmed_count
            ),
            witness_count=inc.witness_count if inc else 0,
            danger_level=danger_level,
            notice_check_status=(
                inc.notice_check_status if inc else "not_run"
            ),
            notice_title=inc.notice_title if inc else None,
            notice_source_url=inc.notice_source_url if inc else None,
            notice_source_domain=inc.notice_source_domain if inc else None,
            notice_checked_at=inc.notice_checked_at if inc else None,
            photo_sha256=inc.photo_sha256 if inc else report.photo_sha256,
            photo_count=inc.photo_count if inc else (1 if report.photo_sha256 else 0),
            reported_at=reported_at,
            confirmed_at=confirmed_at,
            alerted_at=alerted_at,
            all_clear_at=ts,
            audit_hash=ac.audit_hash,
            recheck_count=recheck_count,
            last_rechecked_at=inc.last_rechecked_at if inc else report.last_rechecked_at,
            freshness_status=freshness_status,
            age_minutes=age_minutes,
            is_stale=is_stale,
            needs_recheck=needs_recheck,
            correction_count=correction_count,
            last_corrected_at=inc.last_corrected_at if inc else report.last_corrected_at,
            last_correction_reason=(
                inc.last_correction_reason if inc else report.last_correction_reason
            ),
        )
        candidate = PublicAlert(
            id=ac.id,
            report_id=ac.report_id,
            polling_unit_name=report.polling_unit_name,
            polling_unit_code=report.polling_unit_code,
            lga=report.lga,
            state=report.state,
            category=cast(ProblemCategory, report.category),
            severity=inc.severity if inc else cast(Severity, report.severity),
            alert_type="all_clear",
            lang=typed_lang,
            text=str(getattr(ac, text_attr)),
            audio_url=None,
            photo_url=None,
            unblurred_face_index=None,
            suspect_label=None,
            witness_count=inc.witness_count if inc else 0,
            witnessed_by_me=inc.witnessed_by_me if inc else False,
            report_count=report_count,
            confirmed_count=confirmed_count,
            danger_level=danger_level,
            reported_at=reported_at,
            confirmed_at=confirmed_at,
            alerted_at=alerted_at,
            all_clear_at=ts,
            freshness_status=freshness_status,
            age_minutes=age_minutes,
            is_stale=is_stale,
            needs_recheck=needs_recheck,
            recheck_count=recheck_count,
            correction_count=correction_count,
            why_alert=why_receipt,
            created_at=ts,
        )
        prev = grouped_entries.get(dedup_key)
        if prev is None or ts.timestamp() >= prev[0]:
            grouped_entries[dedup_key] = (int(ts.timestamp()), candidate)

    items = [entry[1] for entry in grouped_entries.values()]
    items.sort(key=lambda item: item.created_at, reverse=True)
    return AlertListResponse(items=items, total=len(items), lang=typed_lang)


def build_alert_receipt(
    session: SessionDep,
    *,
    alert_or_report_id: UUID,
    lang: str = "pcm",
    is_demo: bool = False,
) -> AlertReceiptResponse:
    """Return PII-free 'why this alert was published' receipt for an Alert, All-Clear, or report ID."""
    if lang not in SUPPORTED_ALERT_LANGS:
        raise ApiError(
            422,
            "UNSUPPORTED_LANGUAGE",
            f"Supported languages are: {', '.join(SUPPORTED_ALERT_LANGS)}.",
        )
    typed_lang = cast(AlertLang, lang)

    alert = session.get(Alert, alert_or_report_id)
    all_clear = None if alert else session.get(AllClear, alert_or_report_id)
    report: Report | None = None
    alert_type = "alert"

    if alert is not None:
        report = session.get(Report, alert.report_id)
    elif all_clear is not None:
        report = session.get(Report, all_clear.report_id)
        alert_type = "all_clear"
        alert = session.exec(
            select(Alert).where(Alert.report_id == all_clear.report_id)
        ).first()
    else:
        report = session.get(Report, alert_or_report_id)
        if report is not None:
            alert = session.exec(
                select(Alert).where(Alert.report_id == report.id)
            ).first()
            all_clear = session.exec(
                select(AllClear).where(AllClear.report_id == report.id)
            ).first()

    if (
        report is None
        or report.is_demo != is_demo
        or (is_demo and report.demo_cleared_at is not None)
        or (alert is None and all_clear is None)
    ):
        raise ApiError(404, "ALERT_NOT_FOUND", "Alert not found.")

    _, report_to_incident = group_reports_into_incidents(
        session, is_demo=is_demo, polling_unit_code=report.polling_unit_code
    )
    inc = report_to_incident.get(report.id)

    nc_row = session.exec(
        select(NoticeCheck)
        .where(NoticeCheck.report_id == report.id)
        .order_by(col(NoticeCheck.checked_at).desc())
    ).first()
    matched_notice = (
        session.get(Notice, nc_row.notice_id)
        if nc_row and nc_row.notice_id is not None
        else None
    )
    source_url, source_domain = recorded_source(matched_notice)

    audit_row = session.exec(
        select(AuditLog)
        .where(
            AuditLog.report_id == report.id,
            col(AuditLog.action).in_(["ALERT_SENT", "ALL_CLEAR_SENT"]),
        )
        .order_by(col(AuditLog.created_at).desc())
    ).first()

    reported_at = inc.first_reported_at if inc else report.created_at
    alerted_at = (
        inc.alerted_at
        if inc and inc.alerted_at is not None
        else (alert.created_at if alert is not None else report.created_at)
    )
    all_clear_at = (
        inc.all_clear_at
        if inc and inc.all_clear_at is not None
        else (all_clear.created_at if all_clear is not None else None)
    )
    freshness = compute_freshness(
        status=report.status,
        has_all_clear=all_clear_at is not None,
        last_activity_at=latest_activity_timestamp(
            report.created_at,
            inc.confirmed_at if inc else None,
            alerted_at,
            report.last_rechecked_at,
            report.last_corrected_at,
            all_clear_at,
        ),
        recheck_status=report.recheck_status,
    )

    why_receipt = build_why_alert_receipt(
        lang=typed_lang,
        polling_unit_name=report.polling_unit_name,
        report_count=inc.report_count if inc else 1,
        confirmed_count=inc.confirmed_count if inc else 1,
        independent_confirmers_count=(
            inc.independent_confirmers_count if inc else 1
        ),
        witness_count=inc.witness_count if inc else 0,
        danger_level=inc.danger_level if inc else compute_danger_level(1),
        notice_check_status=cast(
            NoticeCheckStatus,
            inc.notice_check_status
            if inc
            else (nc_row.result if nc_row else "not_run"),
        ),
        notice_title=(
            inc.notice_title
            if inc
            else (matched_notice.title if matched_notice else None)
        ),
        notice_source_url=inc.notice_source_url if inc else source_url,
        notice_source_domain=inc.notice_source_domain if inc else source_domain,
        notice_checked_at=(
            inc.notice_checked_at
            if inc
            else (nc_row.checked_at if nc_row else None)
        ),
        photo_sha256=inc.photo_sha256 if inc else report.photo_sha256,
        photo_count=inc.photo_count if inc else (1 if report.photo_sha256 else 0),
        reported_at=reported_at,
        confirmed_at=inc.confirmed_at if inc else None,
        alerted_at=alerted_at,
        all_clear_at=all_clear_at,
        audit_hash=(
            all_clear.audit_hash
            if alert_type == "all_clear" and all_clear is not None
            else (audit_row.hash if audit_row else None)
        ),
        recheck_count=inc.recheck_count if inc else report.recheck_count,
        last_rechecked_at=(
            inc.last_rechecked_at if inc else report.last_rechecked_at
        ),
        freshness_status=inc.freshness_status if inc else freshness.freshness_status,
        age_minutes=inc.age_minutes if inc else freshness.age_minutes,
        is_stale=inc.is_stale if inc else freshness.is_stale,
        needs_recheck=inc.needs_recheck if inc else freshness.needs_recheck,
        correction_count=inc.correction_count if inc else report.correction_count,
        last_corrected_at=(
            inc.last_corrected_at if inc else report.last_corrected_at
        ),
        last_correction_reason=(
            inc.last_correction_reason if inc else report.last_correction_reason
        ),
    )

    entity_id = (
        all_clear.id
        if alert_type == "all_clear" and all_clear is not None
        else (alert.id if alert is not None else report.id)
    )
    return AlertReceiptResponse(
        id=entity_id,
        report_id=report.id,
        alert_type="all_clear" if alert_type == "all_clear" else "alert",
        lang=typed_lang,
        polling_unit_name=report.polling_unit_name,
        polling_unit_code=report.polling_unit_code,
        lga=report.lga,
        state=report.state,
        category=cast(ProblemCategory, report.category),
        severity=inc.severity if inc else cast(Severity, report.severity),
        why_alert=why_receipt,
    )


@router.get("", response_model=AlertListResponse)
async def list_public_alerts(
    session: SessionDep,
    current_user: OptionalUser = None,
    lang: str = "pcm",
    lga: str | None = None,
    polling_unit_code: str | None = None,
) -> AlertListResponse:
    """Public voter-facing alerts (no login required, no reporter identity exposed)."""
    viewer_id = UUID(current_user.id) if current_user else None
    return build_public_alert_feed(
        session,
        lang=lang,
        lga=lga,
        polling_unit_code=polling_unit_code,
        is_demo=False,
        viewer_id=viewer_id,
    )


@router.get("/{id}/receipt", response_model=AlertReceiptResponse)
async def get_public_alert_receipt(
    id: UUID,
    session: SessionDep,
    lang: str = "pcm",
) -> AlertReceiptResponse:
    """Return tamper-evident 'why this alert was published' receipt (no login, no PII)."""
    return build_alert_receipt(
        session, alert_or_report_id=id, lang=lang, is_demo=False
    )

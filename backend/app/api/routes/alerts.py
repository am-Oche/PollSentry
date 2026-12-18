from typing import cast
from uuid import UUID

from fastapi import APIRouter
from sqlmodel import col, select

from app.api.deps import OptionalUser, SessionDep
from app.core.errors import ApiError
from app.models.tables import Alert, AllClear, Report
from app.schemas.reports import (
    AlertLang,
    AlertListResponse,
    DangerLevel,
    ProblemCategory,
    PublicAlert,
    Severity,
)
from app.services.incidents import (
    compute_danger_level,
    group_reports_into_incidents,
)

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

    _, report_to_incident = group_reports_into_incidents(
        session,
        is_demo=is_demo,
        viewer_id=viewer_id,
        lga=lga,
        polling_unit_code=polling_unit_code,
        confirmed_only=not is_demo,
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
            confirmed_at=inc.confirmed_at if inc else None,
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
            confirmed_at=inc.confirmed_at if inc else None,
            created_at=ts,
        )
        prev = grouped_entries.get(dedup_key)
        if prev is None or ts.timestamp() >= prev[0]:
            grouped_entries[dedup_key] = (int(ts.timestamp()), candidate)

    items = [entry[1] for entry in grouped_entries.values()]
    items.sort(key=lambda item: item.created_at, reverse=True)
    return AlertListResponse(items=items, total=len(items), lang=typed_lang)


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

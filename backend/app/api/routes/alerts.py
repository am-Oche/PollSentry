from typing import cast
from uuid import UUID

from fastapi import APIRouter
from sqlalchemy import func
from sqlmodel import col, select

from app.api.deps import OptionalUser, SessionDep
from app.core.errors import ApiError
from app.models.tables import Alert, AllClear, Report, ReportWitness
from app.schemas.reports import (
    AlertLang,
    AlertListResponse,
    ProblemCategory,
    PublicAlert,
    Severity,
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

    report_ids = list(
        {rep.id for _, rep in alert_rows} | {rep.id for _, rep in all_clear_rows}
    )
    witness_counts: dict[UUID, int] = {}
    witnessed_mine: set[UUID] = set()
    if report_ids:
        w_rows = session.exec(
            select(ReportWitness.report_id, func.count(col(ReportWitness.id)))
            .where(col(ReportWitness.report_id).in_(report_ids))
            .group_by(ReportWitness.report_id)
        ).all()
        witness_counts = {row[0]: int(row[1]) for row in w_rows}
        if viewer_id is not None:
            mine_rows = session.exec(
                select(ReportWitness.report_id).where(
                    col(ReportWitness.report_id).in_(report_ids),
                    ReportWitness.user_id == viewer_id,
                )
            ).all()
            witnessed_mine = set(mine_rows)

    items: list[PublicAlert] = [
        PublicAlert(
            id=alert.id,
            report_id=alert.report_id,
            polling_unit_name=report.polling_unit_name,
            polling_unit_code=report.polling_unit_code,
            lga=report.lga,
            state=report.state,
            category=cast(ProblemCategory, report.category),
            severity=cast(Severity, report.severity),
            alert_type="alert",
            lang=typed_lang,
            text=str(getattr(alert, text_attr)),
            audio_url=(alert.audio_urls or {}).get(typed_lang),
            photo_url=report.photo_blurred_url,
            unblurred_face_index=report.unblurred_face_index,
            suspect_label="alleged" if report.unblurred_face_index is not None else None,
            witness_count=witness_counts.get(report.id, 0),
            witnessed_by_me=report.id in witnessed_mine,
            created_at=alert.created_at,
        )
        for alert, report in alert_rows
    ]

    items.extend(
        PublicAlert(
            id=ac.id,
            report_id=ac.report_id,
            polling_unit_name=report.polling_unit_name,
            polling_unit_code=report.polling_unit_code,
            lga=report.lga,
            state=report.state,
            category=cast(ProblemCategory, report.category),
            severity=cast(Severity, report.severity),
            alert_type="all_clear",
            lang=typed_lang,
            text=str(getattr(ac, text_attr)),
            audio_url=None,
            photo_url=None,
            unblurred_face_index=None,
            suspect_label=None,
            witness_count=witness_counts.get(report.id, 0),
            witnessed_by_me=report.id in witnessed_mine,
            created_at=ac.created_at,
        )
        for ac, report in all_clear_rows
    )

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

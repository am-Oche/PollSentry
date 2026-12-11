from typing import cast

from fastapi import APIRouter
from sqlmodel import col, select

from app.api.deps import SessionDep
from app.core.errors import ApiError
from app.models.tables import Alert, Report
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


@router.get("", response_model=AlertListResponse)
async def list_public_alerts(
    session: SessionDep,
    lang: str = "pcm",
    lga: str | None = None,
    polling_unit_code: str | None = None,
) -> AlertListResponse:
    """Public voter-facing alerts (no login required, no reporter identity exposed)."""
    if lang not in SUPPORTED_ALERT_LANGS:
        raise ApiError(
            422,
            "UNSUPPORTED_LANGUAGE",
            f"Supported languages are: {', '.join(SUPPORTED_ALERT_LANGS)}.",
        )

    typed_lang = cast(AlertLang, lang)
    text_attr = _TEXT_FIELD_BY_LANG[typed_lang]

    stmt = (
        select(Alert, Report)
        .join(Report, col(Alert.report_id) == col(Report.id))
        .where(col(Report.is_demo).is_(False))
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

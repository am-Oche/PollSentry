"""Reporter "My Report" follow view.

The status word, the timeline steps, and the five-language DRAFT labels are
owned by the server: the client only renders what this module returns and never
invents a status. The payload carries no reporter or observer identity (no
name, phone, or email) and never points the voter at another polling unit.
"""

from typing import cast

from sqlmodel import Session, col, func, select

from app.models.tables import Alert, AllClear, Confirmation, Report
from app.schemas.reports import (
    CorrectionStatus,
    FollowLabels,
    FollowStep,
    FollowStepKey,
    FollowStatus,
    MyReportStatusOut,
    RecheckStatus,
    StepState,
)
from app.services.freshness import compute_freshness, latest_activity_timestamp

LABEL_LANGS: tuple[str, ...] = ("en", "pcm", "ha", "yo", "ig")

STEP_ORDER: tuple[FollowStepKey, ...] = (
    "received",
    "waiting_confirmation",
    "confirmed",
    "alert_sent",
    "all_clear",
)

# DRAFT translations — plain words, reviewed together with the alert strings.
STEP_LABELS: dict[FollowStepKey, FollowLabels] = {
    "received": FollowLabels(
        en="Report received",
        pcm="We don receive your report",
        ha="An ya karɓar rahotarka",
        yo="A ti gba ìròyìn rẹ",
        ig="Anyị nwetara ngosi gị",
    ),
    "waiting_confirmation": FollowLabels(
        en="Waiting for a different observer to confirm",
        pcm="We dey wait for another observer to confirm am",
        ha="Ana nan jiran mai kallon na ba ya don ya tabbatar da shi",
        yo="A ń dúró láti pé alábọ́ mìíràn yóò jẹ́rìí rẹ",
        ig="Na-achọ ka onyebuli ọzọ chọpụta ya",
    ),
    "confirmed": FollowLabels(
        en="Confirmed by a different observer",
        pcm="Another observer don confirm am",
        ha="Mai kallon na ba ya ya tabbatar da shi",
        yo="Alábọ́ mìíràn ti ję́rìí rẹ",
        ig="Onyebuli ọzọ achọpụtara ya",
    ),
    "alert_sent": FollowLabels(
        en="Alert sent to voters",
        pcm="Alert don comot go voters",
        ha="An aika faɗakarwa wa masu sa'u",
        yo="A ti fi ìkìlọ̀ ránṣẹ́ sí àwọn olùdìbò",
        ig="Anyị ezigara ndị nwebuli ngosi",
    ),
    "all_clear": FollowLabels(
        en="All-Clear sent",
        pcm="All-Clear don comot",
        ha="An aika All-Clear",
        yo="A ti fi All-Clear ránṣẹ́",
        ig="Anyị ezigara All-Clear",
    ),
}

STATUS_LABELS: dict[FollowStatus, FollowLabels] = {
    "waiting_confirmation": STEP_LABELS["waiting_confirmation"],
    "confirmed": STEP_LABELS["confirmed"],
    "alert_sent": STEP_LABELS["alert_sent"],
    "all_clear": STEP_LABELS["all_clear"],
    "rejected": FollowLabels(
        en="Report rejected by observers",
        pcm="Observers don reject your report",
        ha="Masu kallon sun ki rahotarka",
        yo="Àwọn alábọ́ ti fagile ìròyìn rẹ",
        ig="Ndị onyebuli asịghara ngosi gị",
    ),
    "withdrawn": FollowLabels(
        en="You withdrew this report",
        pcm="You don withdraw dis report",
        ha="Ka janye wannan rahoton",
        yo="O ti fa ìròyìn yìí sẹ́yìn",
        ig="Ị wepụla akụkọ a",
    ),
}

# Generic share text: polling unit + status only, never a name or phone number.
SHARE_TEMPLATES: dict[str, str] = {
    "en": "PollSentry update for {unit}: {label}.",
    "pcm": "PollSentry update for {unit}: {label}.",
    "ha": "Sabbin PollSentry don zuwa {unit}: {label}.",
    "yo": "Àfẹyẹn PollSentry fún {unit}: {label}.",
    "ig": "Nkwanye uru PollSentry maka {unit}: {label}.",
}


def normalize_lang(lang: str | None) -> str:
    """Accept the five supported languages only; fall back to Pidgin."""
    if lang is not None and lang in LABEL_LANGS:
        return lang
    return "pcm"


def derive_follow_status(session: Session, report: Report) -> FollowStatus:
    """Map lifecycle facts (never the client) to the voter-facing status word."""
    if report.status == "withdrawn":
        return "withdrawn"
    if report.status in ("rejected", "rejection_pending_review"):
        return "rejected"

    target_ids = [report.id]
    parent: Report | None = None
    if report.matched_report_id is not None:
        parent = session.get(Report, report.matched_report_id)
        if parent is not None and parent.status not in (
            "rejected",
            "rejection_pending_review",
            "withdrawn",
        ):
            target_ids.append(parent.id)

    has_all_clear = (
        session.exec(
            select(col(AllClear.id)).where(col(AllClear.report_id).in_(target_ids))
        ).first()
        is not None
    )
    if has_all_clear:
        return "all_clear"
    if report.status == "alerted" or (parent is not None and parent.status == "alerted"):
        return "alert_sent"
    if report.status == "confirmed" or (
        parent is not None and parent.status == "confirmed"
    ):
        return "confirmed"
    return "waiting_confirmation"


def build_follow_steps(status: FollowStatus) -> list[FollowStep]:
    """Build the five-step timeline: done behind the status, current on it, todo ahead."""
    current_key: FollowStepKey = (
        "waiting_confirmation" if status in ("rejected", "withdrawn") else status
    )
    current_index = STEP_ORDER.index(current_key)

    steps: list[FollowStep] = []
    for index, key in enumerate(STEP_ORDER):
        if status == "all_clear":
            state: StepState = "done"
        elif index < current_index:
            state = "done"
        elif index == current_index and status != "withdrawn":
            state = "current"
        else:
            state = "todo"
        steps.append(FollowStep(key=key, state=state, labels=STEP_LABELS[key]))
    return steps


def build_status_view(
    session: Session, report: Report, lang: str | None
) -> MyReportStatusOut:
    """Server-owned follow payload for one report (reporter's own view only)."""
    resolved_lang = normalize_lang(lang)
    status = derive_follow_status(session, report)
    label = STATUS_LABELS[status]
    share_text = SHARE_TEMPLATES[resolved_lang].format(
        unit=report.polling_unit_name,
        label=getattr(label, resolved_lang),
    )

    target_ids = [report.id]
    if report.matched_report_id is not None:
        target_ids.append(report.matched_report_id)
    confirmed_at = session.exec(
        select(func.min(col(Confirmation.created_at))).where(
            col(Confirmation.report_id).in_(target_ids)
        )
    ).first()
    alerted_at = session.exec(
        select(func.min(col(Alert.created_at))).where(col(Alert.report_id).in_(target_ids))
    ).first()
    all_clear_at = session.exec(
        select(func.max(col(AllClear.created_at))).where(
            col(AllClear.report_id).in_(target_ids)
        )
    ).first()
    last_activity = latest_activity_timestamp(
        report.created_at,
        confirmed_at,
        alerted_at,
        report.last_rechecked_at,
        report.last_corrected_at,
        all_clear_at,
    )
    freshness = compute_freshness(
        status=report.status,
        has_all_clear=status == "all_clear",
        last_activity_at=last_activity,
        recheck_status=report.recheck_status,
    )

    return MyReportStatusOut(
        report_id=report.id,
        polling_unit_name=report.polling_unit_name,
        polling_unit_code=report.polling_unit_code,
        status=status,
        status_label=label,
        steps=build_follow_steps(status),
        labels_draft=True,
        share_text=share_text,
        is_demo=report.is_demo,
        matched_report_id=report.matched_report_id,
        confirmed_at=confirmed_at,
        recheck_status=cast(RecheckStatus, report.recheck_status),
        recheck_count=report.recheck_count,
        last_rechecked_at=report.last_rechecked_at,
        correction_status=cast(CorrectionStatus, report.correction_status),
        correction_count=report.correction_count,
        last_corrected_at=report.last_corrected_at,
        last_correction_reason=report.last_correction_reason,
        freshness_status=freshness.freshness_status,
        age_minutes=freshness.age_minutes,
        is_stale=freshness.is_stale,
        needs_recheck=freshness.needs_recheck,
        created_at=report.created_at,
    )

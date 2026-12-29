"""Public 'Why-Alert Receipt' builder (zero reporter/observer PII)."""

from datetime import datetime

from app.schemas.reports import (
    AlertLang,
    DangerLevel,
    FreshnessStatus,
    NoticeCheckStatus,
    WhyAlertReceiptOut,
)


def build_why_alert_summary(
    *,
    lang: AlertLang,
    polling_unit_name: str,
    report_count: int,
    confirmed_count: int,
    witness_count: int,
    notice_check_status: NoticeCheckStatus,
    notice_title: str | None,
    has_all_clear: bool,
    recheck_count: int,
    correction_count: int,
) -> str:
    """Build plain-language receipt explanation in the requested language (DRAFT non-EN/PCM)."""
    notice_note_en = (
        f"Notice Checker matched '{notice_title}'."
        if notice_check_status == "matched" and notice_title
        else "Notice Checker ran and recorded the result."
    )
    status_tail_en = (
        " A different observer has since published an All-Clear."
        if has_all_clear
        else ""
    )
    recheck_note_en = (
        f" Rechecked {recheck_count} time(s)." if recheck_count > 0 else ""
    )
    corr_note_en = (
        f" Corrected {correction_count} time(s) with audit history preserved."
        if correction_count > 0
        else ""
    )

    if lang == "en":
        return (
            f"Published for {polling_unit_name} because {report_count} report(s) passed "
            f"the two-person rule ({confirmed_count} independent observer confirmation(s), "
            f"{witness_count} witness tap(s)). {notice_note_en}"
            f"{recheck_note_en}{corr_note_en}{status_tail_en}"
        )

    if lang == "pcm":
        notice_pcm = (
            f"Notice Checker match '{notice_title}'."
            if notice_check_status == "matched" and notice_title
            else "Notice Checker don check am."
        )
        tail_pcm = " Another observer don send All-Clear." if has_all_clear else ""
        return (
            f"Alert comot for {polling_unit_name} because {report_count} report(s) pass "
            f"two-person rule ({confirmed_count} different observer confirm am, "
            f"{witness_count} person say 'I see am too'). {notice_pcm}{tail_pcm}"
        )

    # DRAFT translations — native speakers have not checked them yet.
    if lang == "ha":
        return (
            f"An fitar da sanarwa ga {polling_unit_name}: rahotanni {report_count}, "
            f"tabbatarwar masu sa ido dabam {confirmed_count}, shaidu {witness_count}. "
            f"Binciken sanarwa: {notice_check_status}."
        )
    if lang == "yo":
        return (
            f"A fi ikilo ranse fun {polling_unit_name}: iroyin {report_count}, "
            f"eri alabojuto miran {confirmed_count}, eleri {witness_count}. "
            f"Ayẹwo ifitonileti: {notice_check_status}."
        )
    return (
        f"E ziputara okwa maka {polling_unit_name}: akuko {report_count}, "
        f"nkwado onye nleba anya ozo {confirmed_count}, ndi akaebe {witness_count}. "
        f"Nyocha okwa: {notice_check_status}."
    )


def build_why_alert_receipt(
    *,
    lang: AlertLang,
    polling_unit_name: str,
    report_count: int,
    confirmed_count: int,
    independent_confirmers_count: int,
    witness_count: int,
    danger_level: DangerLevel,
    notice_check_status: NoticeCheckStatus,
    notice_title: str | None,
    notice_source_url: str | None,
    notice_source_domain: str | None,
    notice_checked_at: datetime | None,
    photo_sha256: str | None,
    photo_count: int,
    reported_at: datetime,
    confirmed_at: datetime | None,
    alerted_at: datetime,
    all_clear_at: datetime | None,
    audit_hash: str | None,
    recheck_count: int,
    last_rechecked_at: datetime | None,
    freshness_status: FreshnessStatus,
    age_minutes: int,
    is_stale: bool,
    needs_recheck: bool,
    correction_count: int,
    last_corrected_at: datetime | None,
    last_correction_reason: str | None,
) -> WhyAlertReceiptOut:
    """Assemble tamper-evident public alert receipt without exposing any PII."""
    reason_codes: list[str] = []
    if confirmed_count >= 1 or confirmed_at is not None:
        reason_codes.append("two_person_rule_met")
        reason_codes.append("different_accredited_observer_confirmed")
    if notice_check_status == "matched":
        reason_codes.append("official_inec_notice_matched")
    elif notice_check_status == "unverified":
        reason_codes.append("notice_check_completed")
    if report_count > 1:
        reason_codes.append("corroborating_reports_grouped")
    if witness_count > 0:
        reason_codes.append("witness_corroboration_present")
    if photo_sha256:
        reason_codes.append("photo_sha256_hashed")
    if recheck_count > 0:
        reason_codes.append("observer_rechecked")
    if correction_count > 0:
        reason_codes.append("alert_corrected")
    if all_clear_at is not None:
        reason_codes.append("all_clear_published")

    summary = build_why_alert_summary(
        lang=lang,
        polling_unit_name=polling_unit_name,
        report_count=report_count,
        confirmed_count=confirmed_count,
        witness_count=witness_count,
        notice_check_status=notice_check_status,
        notice_title=notice_title,
        has_all_clear=all_clear_at is not None,
        recheck_count=recheck_count,
        correction_count=correction_count,
    )

    return WhyAlertReceiptOut(
        report_count=report_count,
        confirmed_count=confirmed_count,
        independent_confirmers_count=independent_confirmers_count,
        witness_count=witness_count,
        danger_level=danger_level,
        two_person_verified=bool(confirmed_count >= 1 or confirmed_at is not None),
        notice_check_status=notice_check_status,
        notice_title=notice_title,
        notice_source_url=notice_source_url,
        notice_source_domain=notice_source_domain,
        notice_checked_at=notice_checked_at,
        photo_sha256=photo_sha256,
        photo_count=photo_count,
        reported_at=reported_at,
        confirmed_at=confirmed_at,
        alerted_at=alerted_at,
        all_clear_at=all_clear_at,
        audit_hash=audit_hash,
        recheck_count=recheck_count,
        last_rechecked_at=last_rechecked_at,
        freshness_status=freshness_status,
        age_minutes=age_minutes,
        is_stale=is_stale,
        needs_recheck=needs_recheck,
        correction_count=correction_count,
        last_corrected_at=last_corrected_at,
        last_correction_reason=last_correction_reason,
        reason_codes=reason_codes,
        summary=summary,
    )

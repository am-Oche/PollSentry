from datetime import datetime, timedelta, timezone
from typing import cast
from uuid import UUID

from sqlalchemy import func
from sqlmodel import Session, col, select

from app.models.tables import (
    Alert,
    AllClear,
    Confirmation,
    Notice,
    NoticeCheck,
    Report,
    ReportWitness,
)
from app.schemas.reports import (
    CorrectionStatus,
    DangerLevel,
    DuplicateMatchSummary,
    FreshnessStatus,
    IncidentSummary,
    NoticeCheckStatus,
    ProblemCategory,
    RecheckStatus,
    ReportStatus,
    Severity,
)
from app.services.freshness import compute_freshness, latest_activity_timestamp
from app.services.notice_checker import recorded_source

# Duplicate reports for the same polling unit + problem category within 2 hours merge into one incident.
INCIDENT_WINDOW = timedelta(hours=2)

_SEVERITY_RANK: dict[str, int] = {
    "low": 1,
    "medium": 2,
    "high": 3,
    "critical": 4,
}

_STATUS_RANK: dict[str, int] = {
    "rejected": 0,
    "rejection_pending_review": 1,
    "reported": 2,
    "confirmed": 3,
    "alerted": 4,
}


def compute_danger_level(confirmed_count: int) -> DangerLevel:
    """Compute plain confirmation-count danger word on the server (never influenced by witness taps)."""
    if confirmed_count <= 0:
        return "Unconfirmed"
    if confirmed_count == 1:
        return "Low"
    if confirmed_count == 2:
        return "Medium"
    if confirmed_count == 3:
        return "High"
    return "Critical"


def _as_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def group_reports_into_incidents(
    session: Session,
    *,
    is_demo: bool = False,
    viewer_id: UUID | None = None,
    include_original: bool = False,
    status: ReportStatus | None = None,
    severity: Severity | None = None,
    category: ProblemCategory | None = None,
    lga: str | None = None,
    polling_unit_code: str | None = None,
    needs_recheck: bool | None = None,
    stale_only: bool = False,
) -> tuple[list[IncidentSummary], dict[UUID, IncidentSummary]]:
    """Group duplicate reports by polling_unit_code + category + close time window."""
    stmt = (
        select(Report)
        .where(col(Report.is_demo).is_(is_demo))
        .order_by(col(Report.created_at).asc())
    )
    if is_demo:
        stmt = stmt.where(col(Report.demo_cleared_at).is_(None))
    if status in ("rejected", "rejection_pending_review"):
        stmt = stmt.where(Report.status == status)
    else:
        stmt = stmt.where(
            col(Report.status).notin_(["rejected", "rejection_pending_review", "withdrawn"])
        )
    if category:
        stmt = stmt.where(Report.category == category)
    if lga:
        stmt = stmt.where(col(Report.lga).ilike(lga.strip()))
    if polling_unit_code:
        stmt = stmt.where(Report.polling_unit_code == polling_unit_code.strip())

    reports = session.exec(stmt).all()
    if not reports:
        return [], {}

    report_ids = [r.id for r in reports]
    conf_rows = session.exec(
        select(
            Confirmation.report_id,
            Confirmation.confirmer_id,
            Confirmation.created_at,
        ).where(col(Confirmation.report_id).in_(report_ids))
    ).all()
    conf_counts: dict[UUID, int] = {}
    conf_confirmers: dict[UUID, set[UUID]] = {}
    conf_first_at: dict[UUID, datetime] = {}
    conf_last_at: dict[UUID, datetime] = {}
    for rep_id, confirmer_id, created_at in conf_rows:
        conf_counts[rep_id] = conf_counts.get(rep_id, 0) + 1
        conf_confirmers.setdefault(rep_id, set()).add(confirmer_id)
        prev_first = conf_first_at.get(rep_id)
        if prev_first is None or _as_utc(created_at) < _as_utc(prev_first):
            conf_first_at[rep_id] = created_at
        prev_last = conf_last_at.get(rep_id)
        if prev_last is None or _as_utc(created_at) > _as_utc(prev_last):
            conf_last_at[rep_id] = created_at

    nc_rows = session.exec(
        select(NoticeCheck)
        .where(col(NoticeCheck.report_id).in_(report_ids))
        .order_by(col(NoticeCheck.checked_at).asc())
    ).all()
    nc_latest: dict[UUID, NoticeCheck] = {}
    notice_ids: set[UUID] = set()
    for nc in nc_rows:
        nc_latest[nc.report_id] = nc
        if nc.notice_id is not None:
            notice_ids.add(nc.notice_id)
    nc_status: dict[UUID, NoticeCheckStatus] = {
        rid: cast(NoticeCheckStatus, nc.result) for rid, nc in nc_latest.items()
    }
    notices_by_id: dict[UUID, Notice] = {}
    if notice_ids:
        for notice in session.exec(
            select(Notice).where(col(Notice.id).in_(list(notice_ids)))
        ).all():
            notices_by_id[notice.id] = notice

    alert_rows = session.exec(
        select(Alert.report_id, Alert.created_at).where(
            col(Alert.report_id).in_(report_ids)
        )
    ).all()
    alerted_at_map = {row[0]: _as_utc(row[1]) for row in alert_rows}

    ac_rows = session.exec(
        select(AllClear.report_id, AllClear.created_at).where(
            col(AllClear.report_id).in_(report_ids)
        )
    ).all()
    cleared_at = {row[0]: _as_utc(row[1]) for row in ac_rows}

    witness_rows = session.exec(
        select(ReportWitness.report_id, ReportWitness.user_id).where(
            col(ReportWitness.report_id).in_(report_ids)
        )
    ).all()
    witnesses_by_report: dict[UUID, set[UUID]] = {}
    for rep_id, uid in witness_rows:
        witnesses_by_report.setdefault(rep_id, set()).add(uid)

    # Chronological clustering per (polling_unit_code, category) within INCIDENT_WINDOW
    clusters: list[list[Report]] = []
    latest_cluster_by_pair: dict[tuple[str, str], list[Report]] = {}
    for rep in reports:
        pair = (rep.polling_unit_code, rep.category)
        existing = latest_cluster_by_pair.get(pair)
        if existing is not None:
            last_dt = _as_utc(existing[-1].created_at)
            if _as_utc(rep.created_at) - last_dt <= INCIDENT_WINDOW:
                existing.append(rep)
                continue
        new_cluster = [rep]
        clusters.append(new_cluster)
        latest_cluster_by_pair[pair] = new_cluster

    pair_counter: dict[tuple[str, str], int] = {}
    incidents: list[IncidentSummary] = []
    report_to_incident: dict[UUID, IncidentSummary] = {}

    for cluster in clusters:
        first_rep = cluster[0]
        last_rep = cluster[-1]
        pair = (first_rep.polling_unit_code, first_rep.category)
        idx = pair_counter.get(pair, 0) + 1
        pair_counter[pair] = idx
        incident_key = f"{first_rep.polling_unit_code}::{first_rep.category}::{idx}"

        # Pick representative report with highest status progression, breaking ties by latest timestamp
        representative = max(
            cluster,
            key=lambda r: (_STATUS_RANK.get(r.status, 0), _as_utc(r.created_at)),
        )
        top_severity = max(
            cluster,
            key=lambda r: _SEVERITY_RANK.get(r.severity, 0),
        ).severity

        confirmed_count = sum(conf_counts.get(r.id, 0) for r in cluster)
        danger_level = compute_danger_level(confirmed_count)
        independent_confirmers: set[UUID] = set()
        for r in cluster:
            independent_confirmers.update(conf_confirmers.get(r.id, set()))

        cluster_confirmed_times = [
            conf_first_at[r.id] for r in cluster if r.id in conf_first_at
        ]
        confirmed_at = (
            min(cluster_confirmed_times, key=_as_utc)
            if cluster_confirmed_times
            else None
        )
        cluster_latest_confirm_times = [
            conf_last_at[r.id] for r in cluster if r.id in conf_last_at
        ]
        latest_confirmed_at = (
            max(cluster_latest_confirm_times, key=_as_utc)
            if cluster_latest_confirm_times
            else None
        )

        distinct_witnesses: set[UUID] = set()
        for r in cluster:
            distinct_witnesses.update(witnesses_by_report.get(r.id, set()))

        cluster_nc: NoticeCheckStatus = "not_run"
        chosen_nc: NoticeCheck | None = None
        for r in cluster:
            nc_row = nc_latest.get(r.id)
            if nc_row and nc_row.result == "matched":
                cluster_nc = "matched"
                chosen_nc = nc_row
                break
            if nc_row and nc_row.result == "unverified":
                cluster_nc = "unverified"
                chosen_nc = nc_row

        matched_notice = (
            notices_by_id.get(chosen_nc.notice_id)
            if chosen_nc and chosen_nc.notice_id is not None
            else None
        )
        notice_source_url, notice_source_domain = recorded_source(matched_notice)

        photo_url = None
        voice_url = None
        photo_sha256 = None
        photo_count = 0
        for r in cluster:
            if r.photo_sha256:
                photo_count += 1
        for r in reversed(cluster):
            candidate_photo = r.photo_url if include_original else r.photo_blurred_url
            if photo_url is None and candidate_photo:
                photo_url = candidate_photo
            if photo_sha256 is None and r.photo_sha256:
                photo_sha256 = r.photo_sha256
            if (
                voice_url is None
                and r.voice_url
                and (include_original or not r.is_anonymous)
            ):
                voice_url = r.voice_url

        cluster_alert_times = [
            alerted_at_map[r.id] for r in cluster if r.id in alerted_at_map
        ]
        alerted_at = min(cluster_alert_times) if cluster_alert_times else None
        cluster_clear_times = [cleared_at[r.id] for r in cluster if r.id in cleared_at]
        all_clear_at = max(cluster_clear_times) if cluster_clear_times else None
        has_all_clear = any(
            cleared_at[r.id] >= _as_utc(last_rep.created_at)
            for r in cluster
            if r.id in cleared_at
        )

        recheck_count = sum(r.recheck_count for r in cluster)
        rechecked_times = [r.last_rechecked_at for r in cluster if r.last_rechecked_at]
        last_rechecked_at = max(rechecked_times, key=_as_utc) if rechecked_times else None
        latest_recheck_rep = (
            max(
                (r for r in cluster if r.last_rechecked_at is not None),
                key=lambda r: _as_utc(r.last_rechecked_at),  # type: ignore[arg-type]
                default=representative,
            )
            if rechecked_times
            else representative
        )
        recheck_status = cast(RecheckStatus, latest_recheck_rep.recheck_status)

        correction_count = sum(r.correction_count for r in cluster)
        corrected_times = [r.last_corrected_at for r in cluster if r.last_corrected_at]
        last_corrected_at = max(corrected_times, key=_as_utc) if corrected_times else None
        latest_corr_rep = (
            max(
                (r for r in cluster if r.last_corrected_at is not None),
                key=lambda r: _as_utc(r.last_corrected_at),  # type: ignore[arg-type]
                default=representative,
            )
            if corrected_times
            else representative
        )
        correction_status: CorrectionStatus = (
            "corrected" if correction_count > 0 else "none"
        )

        last_activity = latest_activity_timestamp(
            last_rep.created_at,
            latest_confirmed_at,
            alerted_at,
            last_rechecked_at,
            last_corrected_at,
            all_clear_at,
        )
        freshness = compute_freshness(
            status=representative.status,
            has_all_clear=has_all_clear,
            last_activity_at=last_activity,
            recheck_status=recheck_status,
        )

        inc = IncidentSummary(
            incident_key=incident_key,
            primary_report_id=representative.id,
            report_ids=[r.id for r in cluster],
            polling_unit_name=representative.polling_unit_name,
            polling_unit_code=representative.polling_unit_code,
            lga=representative.lga,
            state=representative.state,
            latitude=representative.latitude,
            longitude=representative.longitude,
            category=cast(ProblemCategory, representative.category),
            severity=cast(Severity, top_severity),
            status=cast(ReportStatus, representative.status),
            what_happened=representative.what_happened,
            photo_url=photo_url,
            voice_url=voice_url,
            is_demo=representative.is_demo,
            report_count=len(cluster),
            confirmed_count=confirmed_count,
            independent_confirmers_count=len(independent_confirmers),
            danger_level=danger_level,
            witness_count=len(distinct_witnesses),
            witnessed_by_me=bool(viewer_id and viewer_id in distinct_witnesses),
            notice_check_status=cluster_nc,
            notice_title=matched_notice.title if matched_notice else None,
            notice_source_url=notice_source_url,
            notice_source_domain=notice_source_domain,
            notice_checked_at=chosen_nc.checked_at if chosen_nc else None,
            photo_sha256=photo_sha256,
            photo_count=photo_count,
            has_all_clear=has_all_clear,
            confirmed_at=confirmed_at,
            alerted_at=alerted_at,
            all_clear_at=all_clear_at,
            recheck_status=recheck_status,
            recheck_count=recheck_count,
            last_rechecked_at=last_rechecked_at,
            correction_status=correction_status,
            correction_count=correction_count,
            last_corrected_at=last_corrected_at,
            last_correction_reason=latest_corr_rep.last_correction_reason,
            freshness_status=freshness.freshness_status,
            age_minutes=freshness.age_minutes,
            is_stale=freshness.is_stale,
            needs_recheck=freshness.needs_recheck,
            first_reported_at=first_rep.created_at,
            last_reported_at=last_rep.created_at,
        )

        # Register lookup map before post-filters so alerts can always find their incident metadata
        for r in cluster:
            report_to_incident[r.id] = inc

        if status and inc.status != status:
            continue
        if severity and inc.severity != severity:
            continue
        if needs_recheck is not None and inc.needs_recheck != needs_recheck:
            continue
        if stale_only and not inc.is_stale:
            continue
        incidents.append(inc)

    incidents.sort(key=lambda item: _as_utc(item.last_reported_at), reverse=True)
    return incidents, report_to_incident


def find_active_duplicate_match(
    session: Session,
    *,
    report: Report,
) -> DuplicateMatchSummary | None:
    """Return matching active incident metadata when other reports already exist in the same window."""
    _, by_report = group_reports_into_incidents(
        session,
        is_demo=report.is_demo,
        polling_unit_code=report.polling_unit_code,
        category=cast(ProblemCategory, report.category),
    )
    inc = by_report.get(report.id)
    if inc is None or inc.report_count <= 1:
        return None
    siblings = [rid for rid in inc.report_ids if rid != report.id]
    return DuplicateMatchSummary(
        incident_key=inc.incident_key,
        primary_report_id=inc.primary_report_id,
        matched_report_ids=siblings,
        report_count=inc.report_count,
        confirmed_count=inc.confirmed_count,
        danger_level=inc.danger_level,
        status=inc.status,
        already_confirmed=inc.confirmed_count > 0 or inc.status in ("confirmed", "alerted"),
        requires_different_observer=True,
    )

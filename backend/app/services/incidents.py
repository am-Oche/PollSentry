from datetime import datetime, timedelta, timezone
from typing import cast
from uuid import UUID

from sqlalchemy import func
from sqlmodel import Session, col, select

from app.models.tables import (
    AllClear,
    Confirmation,
    NoticeCheck,
    Report,
    ReportWitness,
)
from app.schemas.reports import (
    DangerLevel,
    IncidentSummary,
    NoticeCheckStatus,
    ProblemCategory,
    ReportStatus,
    Severity,
)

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
    confirmed_only: bool = False,
) -> tuple[list[IncidentSummary], dict[UUID, IncidentSummary]]:
    """Group duplicate reports by polling_unit_code + category + close time window."""
    stmt = (
        select(Report)
        .where(col(Report.is_demo).is_(is_demo))
        .order_by(col(Report.created_at).asc())
    )
    if is_demo:
        stmt = stmt.where(col(Report.demo_cleared_at).is_(None))
    if confirmed_only:
        # Public view: filter at report level so an unconfirmed duplicate cannot
        # supply text/media or inflate counts for a confirmed cluster.
        stmt = stmt.where(col(Report.status).in_(["confirmed", "alerted"]))
    elif status in ("rejected", "rejection_pending_review"):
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
            func.count(col(Confirmation.id)),
            func.min(col(Confirmation.created_at)),
        )
        .where(col(Confirmation.report_id).in_(report_ids))
        .group_by(Confirmation.report_id)
    ).all()
    conf_counts = {row[0]: int(row[1]) for row in conf_rows}
    conf_first_at = {row[0]: row[2] for row in conf_rows if row[2] is not None}

    nc_rows = session.exec(
        select(NoticeCheck)
        .where(col(NoticeCheck.report_id).in_(report_ids))
        .order_by(col(NoticeCheck.checked_at).asc())
    ).all()
    nc_status: dict[UUID, NoticeCheckStatus] = {}
    for nc in nc_rows:
        nc_status[nc.report_id] = cast(NoticeCheckStatus, nc.result)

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
        cluster_confirmed_times = [
            conf_first_at[r.id] for r in cluster if r.id in conf_first_at
        ]
        confirmed_at = (
            min(cluster_confirmed_times, key=_as_utc)
            if cluster_confirmed_times
            else None
        )

        distinct_witnesses: set[UUID] = set()
        for r in cluster:
            distinct_witnesses.update(witnesses_by_report.get(r.id, set()))

        cluster_nc: NoticeCheckStatus = "not_run"
        for r in cluster:
            res = nc_status.get(r.id, "not_run")
            if res == "matched":
                cluster_nc = "matched"
                break
            if res == "unverified":
                cluster_nc = "unverified"

        photo_url = None
        voice_url = None
        for r in reversed(cluster):
            candidate_photo = r.photo_url if include_original else r.photo_blurred_url
            if photo_url is None and candidate_photo:
                photo_url = candidate_photo
            if (
                voice_url is None
                and r.voice_url
                and (include_original or not r.is_anonymous)
            ):
                voice_url = r.voice_url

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
            danger_level=danger_level,
            witness_count=len(distinct_witnesses),
            witnessed_by_me=bool(viewer_id and viewer_id in distinct_witnesses),
            notice_check_status=cluster_nc,
            # A report sent after the All-Clear means the problem is open again
            has_all_clear=any(
                cleared_at[r.id] >= _as_utc(last_rep.created_at)
                for r in cluster
                if r.id in cleared_at
            ),
            confirmed_at=confirmed_at,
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
        incidents.append(inc)

    incidents.sort(key=lambda item: _as_utc(item.last_reported_at), reverse=True)
    return incidents, report_to_incident

import secrets
from datetime import datetime, timezone
from typing import Annotated, Literal, cast
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, Form, Request, Response, UploadFile
from sqlalchemy import func
from sqlmodel import col, select

from app.api.deps import (
    AdminUser,
    CurrentUser,
    ObserverUser,
    OptionalUser,
    ReporterUser,
    SessionDep,
)
from app.core.auth import SupabaseClientDep, require_roles
from app.core.errors import ApiError
from app.core.rate_limit import limiter
from app.models.tables import (
    Alert,
    AllClear,
    AuditLog,
    Confirmation,
    Notice,
    NoticeCheck,
    PollingUnit,
    RejectionReview,
    Report,
    ReportCorrection,
    ReportMedia,
    ReportRecheck,
    ReportWitness,
)
from app.schemas.auth import UserOut
from app.schemas.reports import (
    AlertAudioUrls,
    AlertRecordOut,
    AlertTranslations,
    AllClearRecordOut,
    AuditAction,
    AuditIntegrityOut,
    AuditLogOut,
    ConfirmationOut,
    ConfirmReportRequest,
    ConfirmReportResponse,
    CorrectionOut,
    CorrectionRequest,
    CorrectionStatus,
    CreateAlertRequest,
    CreateReportResponse,
    DuplicateCandidateOut,
    DuplicateListResponse,
    EvidencePackOut,
    MapPin,
    MatchConfirmRequest,
    MatchConfirmResponse,
    MediaFileType,
    MyReportStatusOut,
    NoticeCheckOut,
    NoticeCheckRequest,
    NoticeCheckStatus,
    PendingRejectionItem,
    PendingRejectionListResponse,
    PhotoBlurStatus,
    PhotoVerifyOut,
    ProblemCategory,
    RecheckOut,
    RecheckRequest,
    RecheckStatus,
    RejectReportRequest,
    RejectReportResponse,
    RejectionReviewOut,
    ReportDetail,
    ReportListResponse,
    ReportMediaOut,
    ReportStatus,
    ReportSummary,
    ReviewRejectionRequest,
    ReviewRejectionResponse,
    Severity,
    UnblurSuspectRequest,
    UnblurSuspectResponse,
    WithdrawReportRequest,
    WithdrawReportResponse,
    WitnessToggleResponse,
)
from app.services.alerts import (
    build_alert_translations,
    build_all_clear_translations,
)
from app.services.audit import append_audit_entry, verify_audit_chain
from app.services.follow import build_status_view
from app.services.freshness import compute_freshness, latest_activity_timestamp
from app.services.idempotency import (
    IdempotencyKeyHeader,
    compute_request_hash,
    lookup_idempotent_replay,
    normalize_idempotency_key,
    save_idempotent_response,
)
from app.services.incidents import (
    find_active_duplicate_match,
    group_reports_into_incidents,
)
from app.services.notice_checker import match_official_notice, recorded_source
from app.services.people import (
    DeviceId,
    ensure_different_person,
    is_same_person_for_report,
)
from app.services.photo_processing import (
    process_uploaded_photo,
    render_unblurred_suspect_photo,
)
from app.services.storage import StorageDep, compute_sha256_bytes
from app.services.users import ensure_user_account, ensure_user_row
from app.services.withdraw import new_withdraw_code, withdraw_by_code

router = APIRouter(prefix="/reports", tags=["Reports"])

ObserverOrAdminUser = Annotated[UserOut, Depends(require_roles("observer", "admin"))]


# On an anonymous report these audit rows could point at the reporter.
_ANONYMOUS_HIDDEN_ACTIONS = ("REPORT_CREATED", "WITNESS_ADDED", "WITNESS_REMOVED")


def _get_report(session: SessionDep, id: UUID, *, lock: bool = False) -> Report | None:
    """Load a report. A withdrawn report does not exist for anyone."""
    report = session.get(Report, id, with_for_update=True if lock else None)
    return None if report is None or report.status == "withdrawn" else report


def _to_summary(
    report: Report,
    *,
    confirmation_count: int,
    notice_check_status: NoticeCheckStatus,
    include_original: bool = False,
    has_all_clear: bool = False,
    confirmed_at: datetime | None = None,
    last_confirmed_at: datetime | None = None,
    alerted_at: datetime | None = None,
    all_clear_at: datetime | None = None,
    witness_count: int = 0,
    witnessed_by_me: bool = False,
    viewer_id: UUID | None = None,
) -> ReportSummary:
    public_photo_url = (
        report.photo_url if include_original else report.photo_blurred_url
    )
    # Reporters can be observers too, so voters and the public only ever see their own id.
    # Demo rows carry fixed sample ids, never a real account.
    if report.is_anonymous:
        show_reporter_id = not report.is_demo and report.reporter_id == viewer_id
    else:
        show_reporter_id = (
            include_original or report.is_demo or report.reporter_id == viewer_id
        )
    # A voice or video can identify an anonymous reporter: observers/admins only.
    show_recordings = include_original or not report.is_anonymous
    last_activity = latest_activity_timestamp(
        report.created_at,
        confirmed_at,
        last_confirmed_at,
        alerted_at,
        report.last_rechecked_at,
        report.last_corrected_at,
        all_clear_at,
    )
    freshness = compute_freshness(
        status=report.status,
        has_all_clear=has_all_clear,
        last_activity_at=last_activity,
        recheck_status=report.recheck_status,
    )
    return ReportSummary(
        id=report.id,
        reporter_id=report.reporter_id if show_reporter_id else None,
        is_anonymous=report.is_anonymous,
        polling_unit_name=report.polling_unit_name,
        polling_unit_code=report.polling_unit_code,
        lga=report.lga,
        state=report.state,
        latitude=report.latitude,
        longitude=report.longitude,
        what_happened=report.what_happened,
        category=cast(ProblemCategory, report.category),
        severity=cast(Severity, report.severity),
        status=cast(ReportStatus, report.status),
        rejection_reason=report.rejection_reason if include_original else None,
        photo_sha256=report.photo_sha256,
        photo_url=public_photo_url,
        photo_blurred_url=report.photo_blurred_url,
        photo_original_url=report.photo_url if include_original else None,
        faces_blurred_count=report.faces_blurred_count,
        photo_exif_stripped=report.photo_exif_stripped,
        photo_size_kb_before=report.photo_size_kb_before,
        photo_size_kb_after=report.photo_size_kb_after,
        unblurred_face_index=report.unblurred_face_index,
        unblur_reason=report.unblur_reason if include_original else None,
        unblurred_at=report.unblurred_at,
        suspect_label="alleged" if report.unblurred_face_index is not None else None,
        video_url=report.video_url if show_recordings else None,
        voice_url=report.voice_url if show_recordings else None,
        is_demo=report.is_demo,
        has_all_clear=has_all_clear,
        confirmation_count=confirmation_count,
        confirmed_at=confirmed_at,
        witness_count=witness_count,
        witnessed_by_me=witnessed_by_me,
        notice_check_status=notice_check_status,
        matched_report_id=report.matched_report_id,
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


def _witness_stats_for_reports(
    session: SessionDep,
    report_ids: list[UUID],
    *,
    viewer_id: UUID | None = None,
) -> tuple[dict[UUID, int], set[UUID]]:
    """Return batch (witness_count_by_report, witnessed_by_me_ids) without exposing user IDs."""
    if not report_ids:
        return {}, set()
    rows = session.exec(
        select(ReportWitness.report_id, func.count(col(ReportWitness.id)))
        .where(col(ReportWitness.report_id).in_(report_ids))
        .group_by(ReportWitness.report_id)
    ).all()
    counts = {row[0]: int(row[1]) for row in rows}

    mine: set[UUID] = set()
    if viewer_id is not None:
        mine_rows = session.exec(
            select(ReportWitness.report_id).where(
                col(ReportWitness.report_id).in_(report_ids),
                ReportWitness.user_id == viewer_id,
            )
        ).all()
        mine = set(mine_rows)
    return counts, mine


def _to_rejection_review_out(review: RejectionReview) -> RejectionReviewOut:
    decision: Literal["agree", "overturn"] | None = None
    if review.review_decision in ("agree", "overturn"):
        decision = cast(Literal["agree", "overturn"], review.review_decision)
    return RejectionReviewOut(
        id=review.id,
        report_id=review.report_id,
        rejected_by_observer_id=review.rejected_by_observer_id,
        rejection_reason=review.rejection_reason,
        rejected_at=review.rejected_at,
        reviewed_by_observer_id=review.reviewed_by_observer_id,
        review_decision=decision,
        review_note=review.review_note,
        reviewed_at=review.reviewed_at,
    )


async def create_report_record(
    session: SessionDep,
    *,
    current_user: UserOut,
    storage: StorageDep,
    polling_unit_name: str,
    polling_unit_code: str,
    latitude: float,
    longitude: float,
    what_happened: str,
    category: ProblemCategory,
    severity: Severity,
    photo: UploadFile | None = None,
    video: UploadFile | None = None,
    voice: UploadFile | None = None,
    is_anonymous: bool = False,
    is_demo: bool = False,
    idempotency_key: str | None = None,
) -> CreateReportResponse:
    """Create a report record with silent photo SHA-256, face blur, EXIF strip, and audit entry."""
    reporter_uuid = ensure_user_row(session, current_user)

    raw_photo_bytes: bytes | None = None
    photo_content_type: str | None = None
    photo_sha256: str | None = None
    if photo is not None and photo.filename:
        raw_photo_bytes = await photo.read()
        photo_content_type = storage._validate_upload("photo", photo, raw_photo_bytes)
        photo_sha256 = compute_sha256_bytes(raw_photo_bytes)

    extra_media: list[tuple[str, UploadFile, bytes, str, str]] = []
    extra_digests: dict[str, str | None] = {"video": None, "voice": None}
    for ftype, upload in (("video", video), ("voice", voice)):
        if upload is None or not upload.filename:
            continue
        raw_bytes = await upload.read()
        ctype = storage._validate_upload(ftype, upload, raw_bytes)
        sha = compute_sha256_bytes(raw_bytes)
        extra_digests[ftype] = sha
        extra_media.append((ftype, upload, raw_bytes, ctype, sha))

    idem_scope = "POST:/demo/reports" if is_demo else "POST:/reports"
    req_hash = compute_request_hash(
        {
            "polling_unit_name": polling_unit_name.strip(),
            "polling_unit_code": polling_unit_code.strip(),
            "latitude": latitude,
            "longitude": longitude,
            "what_happened": what_happened.strip(),
            "category": category,
            "severity": severity,
            "is_anonymous": is_anonymous,
            "is_demo": is_demo,
            "photo_sha256": photo_sha256,
            "video_sha256": extra_digests["video"],
            "voice_sha256": extra_digests["voice"],
        }
    )
    if idempotency_key:
        replay = lookup_idempotent_replay(
            session,
            scope=idem_scope,
            actor_id=reporter_uuid,
            key=idempotency_key,
            request_hash=req_hash,
        )
        if replay is not None:
            return cast(CreateReportResponse, replay)

    pu = session.exec(
        select(PollingUnit).where(PollingUnit.code == polling_unit_code.strip())
    ).first()

    report_id = uuid4()
    created_at = datetime.now(timezone.utc)

    photo_url: str | None = None
    photo_blurred_url: str | None = None
    faces_blurred_count: int = 0
    photo_exif_stripped: bool = False
    photo_size_kb_before: int | None = None
    photo_size_kb_after: int | None = None
    video_url: str | None = None
    voice_url: str | None = None
    media_rows: list[ReportMedia] = []

    if (
        raw_photo_bytes is not None
        and photo is not None
        and photo.filename
        and photo_content_type is not None
        and photo_sha256 is not None
    ):
        orig_stored = await storage.save_media_bytes(
            report_id=str(report_id),
            file_type="photo",
            filename=photo.filename,
            content_type=photo_content_type,
            content=raw_photo_bytes,
        )
        photo_url = orig_stored.storage_url
        media_rows.append(
            ReportMedia(
                report_id=report_id,
                file_type="photo",
                file_url=orig_stored.storage_url,
                sha256=photo_sha256,
                created_at=created_at,
            )
        )

        processed = process_uploaded_photo(raw_photo_bytes)
        if processed is not None:
            photo_blurred_url = await storage.save_bytes(
                report_id=str(report_id),
                file_type="photo",
                filename=f"blurred-{photo_sha256[:12]}.jpg",
                content=processed.blurred_bytes,
                content_type="image/jpeg",
            )
            faces_blurred_count = processed.faces_blurred_count
            photo_exif_stripped = processed.exif_stripped
            photo_size_kb_before = processed.size_kb_before
            photo_size_kb_after = processed.size_kb_after

    for ftype, upload, raw_bytes, ctype, sha in extra_media:
        assert upload.filename is not None
        stored = await storage.save_media_bytes(
            report_id=str(report_id),
            file_type=ftype,
            filename=upload.filename,
            content_type=ctype,
            content=raw_bytes,
        )
        if ftype == "video":
            video_url = stored.storage_url
        elif ftype == "voice":
            voice_url = stored.storage_url

        media_rows.append(
            ReportMedia(
                report_id=report_id,
                file_type=ftype,
                file_url=stored.storage_url,
                sha256=sha,
                created_at=created_at,
            )
        )

    withdraw_code, withdraw_code_hash = new_withdraw_code()
    report = Report(
        id=report_id,
        reporter_id=reporter_uuid,
        polling_unit_name=polling_unit_name.strip(),
        polling_unit_code=polling_unit_code.strip(),
        lga=pu.lga if pu else "AMAC",
        state=pu.state if pu else "FCT",
        latitude=latitude,
        longitude=longitude,
        what_happened=what_happened.strip(),
        category=category,
        severity=severity,
        photo_url=photo_url,
        photo_blurred_url=photo_blurred_url,
        video_url=video_url,
        voice_url=voice_url,
        photo_sha256=photo_sha256,
        faces_blurred_count=faces_blurred_count,
        photo_exif_stripped=photo_exif_stripped,
        photo_size_kb_before=photo_size_kb_before,
        photo_size_kb_after=photo_size_kb_after,
        status="reported",
        is_anonymous=is_anonymous,
        withdraw_code_hash=withdraw_code_hash,
        is_demo=is_demo,
        created_at=created_at,
    )
    session.add(report)
    for m in media_rows:
        session.add(m)

    audit_data = photo_sha256 or "no-photo"
    if is_anonymous:
        # Random part: otherwise the public hash could be tested against known user ids.
        audit_data = f"{audit_data}|{secrets.token_hex(16)}"
    append_audit_entry(
        session,
        report_id=report_id,
        actor_id=reporter_uuid,
        action="REPORT_CREATED",
        data=audit_data,
    )
    session.commit()
    session.refresh(report)

    summary = _to_summary(
        report,
        confirmation_count=0,
        notice_check_status="not_run",
        include_original=current_user.role in ("observer", "admin"),
        viewer_id=reporter_uuid,
    )
    pin = MapPin(
        latitude=report.latitude,
        longitude=report.longitude,
        status=cast(ReportStatus, report.status),
        severity=cast(Severity, report.severity),
    )
    matched_incident = find_active_duplicate_match(session, report=report)
    response_model = CreateReportResponse(
        report=summary,
        pin=pin,
        withdraw_code=withdraw_code,
        matched_incident=matched_incident,
    )
    return cast(
        CreateReportResponse,
        save_idempotent_response(
            session,
            scope=idem_scope,
            actor_id=reporter_uuid,
            key=idempotency_key,
            request_hash=req_hash,
            status_code=201,
            response_model=response_model,
            resource_id=report.id,
            is_demo=is_demo,
        ),
    )


@router.post("", status_code=201, response_model=CreateReportResponse)
@limiter.limit("10/minute")
async def create_report(
    request: Request,  # noqa: ARG001
    session: SessionDep,
    current_user: ReporterUser,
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
    """Create a report as a logged-in voter or observer, supporting offline Idempotency-Key retries."""
    resolved_key = normalize_idempotency_key(idempotency_key, body_key=client_request_id)
    return await create_report_record(
        session,
        current_user=current_user,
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
        is_demo=False,
        idempotency_key=resolved_key,
    )


@router.post("/withdraw", response_model=WithdrawReportResponse)
@limiter.limit("10/minute")
async def withdraw_report(
    request: Request,  # noqa: ARG001
    payload: WithdrawReportRequest,
    session: SessionDep,
) -> WithdrawReportResponse:
    """Withdraw an unconfirmed report with its private code (the code is the permission)."""
    return withdraw_by_code(session, payload.code, is_demo=False)


def query_filtered_reports(
    session: SessionDep,
    *,
    status: ReportStatus | None = None,
    severity: Severity | None = None,
    category: ProblemCategory | None = None,
    lga: str | None = None,
    polling_unit_code: str | None = None,
    include_original: bool = False,
    is_demo: bool = False,
    viewer_id: UUID | None = None,
    needs_recheck: bool | None = None,
    stale_only: bool = False,
) -> list[ReportSummary]:
    """Query filtered reports with batch confirmation/notice counts (no reporter PII)."""
    stmt = (
        select(Report)
        .where(col(Report.is_demo).is_(is_demo), Report.status != "withdrawn")
        .order_by(col(Report.created_at).desc())
    )
    if is_demo:
        stmt = stmt.where(col(Report.demo_cleared_at).is_(None))
    if status:
        stmt = stmt.where(Report.status == status)
    if severity:
        stmt = stmt.where(Report.severity == severity)
    if category:
        stmt = stmt.where(Report.category == category)
    if lga:
        stmt = stmt.where(col(Report.lga).ilike(lga.strip()))
    if polling_unit_code:
        stmt = stmt.where(Report.polling_unit_code == polling_unit_code.strip())

    reports = session.exec(stmt).all()
    if not reports:
        return []

    report_ids = [r.id for r in reports]
    conf_rows = session.exec(
        select(
            Confirmation.report_id,
            func.count(col(Confirmation.id)),
            func.min(col(Confirmation.created_at)),
            func.max(col(Confirmation.created_at)),
        )
        .where(col(Confirmation.report_id).in_(report_ids))
        .group_by(Confirmation.report_id)
    ).all()
    conf_counts = {row[0]: int(row[1]) for row in conf_rows}
    conf_first_at = {row[0]: row[2] for row in conf_rows if row[2] is not None}
    conf_last_at = {row[0]: row[3] for row in conf_rows if row[3] is not None}

    nc_rows = session.exec(
        select(NoticeCheck)
        .where(col(NoticeCheck.report_id).in_(report_ids))
        .order_by(col(NoticeCheck.checked_at).asc())
    ).all()
    nc_status: dict[UUID, NoticeCheckStatus] = {}
    for nc in nc_rows:
        nc_status[nc.report_id] = cast(NoticeCheckStatus, nc.result)

    alert_rows = session.exec(
        select(Alert.report_id, Alert.created_at).where(
            col(Alert.report_id).in_(report_ids)
        )
    ).all()
    alerted_at_map = {row[0]: row[1] for row in alert_rows}

    ac_rows = session.exec(
        select(AllClear.report_id, AllClear.created_at).where(
            col(AllClear.report_id).in_(report_ids)
        )
    ).all()
    cleared_at_map = {row[0]: row[1] for row in ac_rows}

    witness_counts, witnessed_mine = _witness_stats_for_reports(
        session, report_ids, viewer_id=viewer_id
    )

    items = [
        _to_summary(
            r,
            confirmation_count=conf_counts.get(r.id, 0),
            confirmed_at=conf_first_at.get(r.id),
            last_confirmed_at=conf_last_at.get(r.id),
            alerted_at=alerted_at_map.get(r.id),
            all_clear_at=cleared_at_map.get(r.id),
            notice_check_status=nc_status.get(r.id, "not_run"),
            include_original=include_original,
            has_all_clear=r.id in cleared_at_map,
            witness_count=witness_counts.get(r.id, 0),
            witnessed_by_me=r.id in witnessed_mine,
            viewer_id=viewer_id,
        )
        for r in reports
    ]
    if needs_recheck is not None:
        items = [item for item in items if item.needs_recheck == needs_recheck]
    if stale_only:
        items = [item for item in items if item.is_stale]
    return items


@router.get("", response_model=ReportListResponse)
async def list_reports(
    session: SessionDep,
    current_user: OptionalUser = None,
    status: ReportStatus | None = None,
    severity: Severity | None = None,
    category: ProblemCategory | None = None,
    lga: str | None = None,
    polling_unit_code: str | None = None,
    needs_recheck: bool | None = None,
    stale_only: bool = False,
) -> ReportListResponse:
    """List reports for map, confirm queue, and admin filters (without reporter PII)."""
    include_original = bool(
        current_user and current_user.role in ("observer", "admin")
    )
    viewer_id = UUID(current_user.id) if current_user else None
    items = query_filtered_reports(
        session,
        status=status,
        severity=severity,
        category=category,
        lga=lga,
        polling_unit_code=polling_unit_code,
        include_original=include_original,
        viewer_id=viewer_id,
        needs_recheck=needs_recheck,
        stale_only=stale_only,
    )
    return ReportListResponse(items=items, total=len(items))


@router.get(
    "/rejected-pending-review",
    tags=["Confirm & Notice Check"],
    response_model=PendingRejectionListResponse,
)
async def list_rejected_pending_review(
    session: SessionDep,
    current_user: ObserverOrAdminUser,
) -> PendingRejectionListResponse:
    """List reports rejected by Observer 1 awaiting second-observer review."""
    if current_user.role == "observer":
        db_user = ensure_user_account(session, current_user)
        if not db_user.can_second_review:
            raise ApiError(
                403,
                "SECOND_REVIEW_FORBIDDEN",
                "Only observers with second-review access can view pending rejections.",
            )

    pending_reports = session.exec(
        select(Report)
        .where(
            Report.status == "rejection_pending_review",
            col(Report.is_demo).is_(False),
        )
        .order_by(col(Report.created_at).desc())
    ).all()

    items: list[PendingRejectionItem] = []
    for rep in pending_reports:
        review = session.exec(
            select(RejectionReview)
            .where(
                RejectionReview.report_id == rep.id,
                col(RejectionReview.reviewed_at).is_(None),
            )
            .order_by(col(RejectionReview.rejected_at).desc())
        ).first()
        if not review:
            continue

        detail = build_report_detail(rep.id, session, include_original=True)
        items.append(
            PendingRejectionItem(
                report=detail.report,
                notice_check=detail.notice_check,
                rejected_by_observer_id=review.rejected_by_observer_id,
                rejection_reason=review.rejection_reason,
                rejected_at=review.rejected_at,
            )
        )

    return PendingRejectionListResponse(items=items, total=len(items))


def build_report_detail(
    id: UUID,
    session: SessionDep,
    *,
    include_original: bool = False,
    require_demo: bool | None = None,
    viewer_id: UUID | None = None,
) -> ReportDetail:
    """Load ReportDetail for a single report ID.

    include_original is True only for observers/admins. Everyone else gets no
    original photo, no observer ids, and no observer-written notes or reasons.
    """
    report = _get_report(session, id)
    if not report:
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")
    if require_demo is False and report.is_demo:
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")
    if require_demo is True and (not report.is_demo or report.demo_cleared_at is not None):
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")

    confirmations = session.exec(
        select(Confirmation)
        .where(Confirmation.report_id == id)
        .order_by(col(Confirmation.created_at).asc())
    ).all()

    latest_nc = session.exec(
        select(NoticeCheck)
        .where(NoticeCheck.report_id == id)
        .order_by(col(NoticeCheck.checked_at).desc())
    ).first()

    notice_check_out: NoticeCheckOut | None = None
    if latest_nc:
        notice = session.get(Notice, latest_nc.notice_id) if latest_nc.notice_id else None
        source_url, source_domain = recorded_source(notice)
        check_audit = session.exec(
            select(AuditLog)
            .where(AuditLog.report_id == id, AuditLog.action == "NOTICE_CHECKED")
            .order_by(col(AuditLog.created_at).desc())
        ).first()
        notice_check_out = NoticeCheckOut(
            id=latest_nc.id,
            report_id=latest_nc.report_id,
            result="matched" if latest_nc.result == "matched" else "unverified",
            notice_id=latest_nc.notice_id,
            notice_title=notice.title if notice else None,
            source_url=source_url,
            source_domain=source_domain,
            checked_at=latest_nc.checked_at,
            audit_hash=check_audit.hash if check_audit else None,
        )

    alert_row = session.exec(select(Alert).where(Alert.report_id == id)).first()
    alert_out: AlertRecordOut | None = None
    if alert_row:
        alert_out = AlertRecordOut(
            id=alert_row.id,
            report_id=alert_row.report_id,
            status=cast(ReportStatus, report.status),
            translations=AlertTranslations(
                pcm=alert_row.pidgin_text,
                ha=alert_row.hausa_text,
                yo=alert_row.yoruba_text,
                ig=alert_row.igbo_text,
                en=alert_row.english_text,
            ),
            audio_urls=AlertAudioUrls(**(alert_row.audio_urls or {})),
            created_at=alert_row.created_at,
        )

    all_clear_row = session.exec(select(AllClear).where(AllClear.report_id == id)).first()
    all_clear_out: AllClearRecordOut | None = None
    if all_clear_row:
        all_clear_out = AllClearRecordOut(
            id=all_clear_row.id,
            report_id=all_clear_row.report_id,
            sent_by_observer_id=(
                all_clear_row.sent_by_observer_id if include_original else None
            ),
            translations=AlertTranslations(
                pcm=all_clear_row.pidgin_text,
                ha=all_clear_row.hausa_text,
                yo=all_clear_row.yoruba_text,
                ig=all_clear_row.igbo_text,
                en=all_clear_row.english_text,
            ),
            created_at=all_clear_row.created_at,
            audit_hash=all_clear_row.audit_hash,
        )

    media_rows = session.exec(
        select(ReportMedia)
        .where(ReportMedia.report_id == id)
        .order_by(col(ReportMedia.created_at).asc())
    ).all()
    recheck_rows = session.exec(
        select(ReportRecheck)
        .where(ReportRecheck.report_id == id)
        .order_by(col(ReportRecheck.created_at).asc())
    ).all()
    correction_rows = session.exec(
        select(ReportCorrection)
        .where(ReportCorrection.report_id == id)
        .order_by(col(ReportCorrection.created_at).asc())
    ).all()
    audit_rows = session.exec(
        select(AuditLog)
        .where(AuditLog.report_id == id)
        .order_by(col(AuditLog.created_at).asc())
    ).all()

    witness_counts, witnessed_mine = _witness_stats_for_reports(
        session, [report.id], viewer_id=viewer_id
    )

    summary = _to_summary(
        report,
        confirmation_count=len(confirmations),
        confirmed_at=confirmations[0].created_at if confirmations else None,
        last_confirmed_at=confirmations[-1].created_at if confirmations else None,
        alerted_at=alert_row.created_at if alert_row else None,
        all_clear_at=all_clear_row.created_at if all_clear_row else None,
        notice_check_status=notice_check_out.result if notice_check_out else "not_run",
        include_original=include_original,
        has_all_clear=all_clear_out is not None,
        witness_count=witness_counts.get(report.id, 0),
        witnessed_by_me=report.id in witnessed_mine,
        viewer_id=viewer_id,
    )

    return ReportDetail(
        report=summary,
        confirmations=[
            ConfirmationOut(
                id=c.id,
                report_id=c.report_id,
                confirmer_id=c.confirmer_id if include_original else None,
                note=c.note if include_original else None,
                created_at=c.created_at,
            )
            for c in confirmations
        ],
        notice_check=notice_check_out,
        alert=alert_out,
        all_clear=all_clear_out,
        rechecks=[
            RecheckOut(
                id=rc.id,
                report_id=rc.report_id,
                observer_id=rc.observer_id if include_original else None,
                outcome=cast(Literal["still_active", "could_not_verify", "resolved"], rc.outcome),
                note=rc.note if include_original else None,
                freshness_status=summary.freshness_status,
                recheck_count=report.recheck_count,
                created_at=rc.created_at,
            )
            for rc in recheck_rows
        ],
        corrections=[
            CorrectionOut(
                id=cr.id,
                report_id=cr.report_id,
                corrected_by_id=cr.corrected_by_id if include_original else None,
                previous_category=cast(ProblemCategory, cr.previous_category),
                new_category=cast(ProblemCategory, cr.new_category),
                previous_severity=cast(Severity, cr.previous_severity),
                new_severity=cast(Severity, cr.new_severity),
                previous_polling_unit_code=cr.previous_polling_unit_code,
                new_polling_unit_code=cr.new_polling_unit_code,
                previous_what_happened=cr.previous_what_happened,
                new_what_happened=cr.new_what_happened,
                reason=cr.reason,
                alert_updated=alert_row is not None,
                audit_hash=cr.audit_hash,
                created_at=cr.created_at,
            )
            for cr in correction_rows
        ],
        media=[
            ReportMediaOut(
                id=m.id,
                file_type=cast(MediaFileType, m.file_type),
                playback_url=(
                    report.photo_blurred_url
                    if m.file_type == "photo"
                    and not include_original
                    and report.photo_blurred_url
                    else m.file_url
                ),
                sha256=m.sha256,
                created_at=m.created_at,
            )
            for m in media_rows
            # No blurred copy (photo could not be processed): never show the original.
            if include_original
            or (
                report.photo_blurred_url
                if m.file_type == "photo"
                else not report.is_anonymous
            )
        ],
        audit_log=[
            AuditLogOut(
                id=a.id,
                report_id=a.report_id,
                actor_id=(
                    a.actor_id
                    if include_original
                    and not (
                        report.is_anonymous and a.action in _ANONYMOUS_HIDDEN_ACTIONS
                    )
                    else None
                ),
                action=cast(AuditAction, a.action),
                previous_hash=a.previous_hash,
                hash=a.hash,
                created_at=a.created_at,
            )
            for a in audit_rows
        ],
    )


@router.get("/{id}", response_model=ReportDetail)
async def get_report(
    id: UUID,
    session: SessionDep,
    current_user: OptionalUser = None,
) -> ReportDetail:
    """Get a single report with confirmations, notice check, alert, media, and audit log."""
    include_original = bool(
        current_user and current_user.role in ("observer", "admin")
    )
    viewer_id = UUID(current_user.id) if current_user else None
    return build_report_detail(
        id,
        session,
        include_original=include_original,
        require_demo=False,
        viewer_id=viewer_id,
    )


@router.get("/{id}/status", response_model=MyReportStatusOut)
async def get_my_report_status(
    id: UUID,
    session: SessionDep,
    current_user: CurrentUser,
    lang: str = "pcm",
) -> MyReportStatusOut:
    """Follow your own report: server-owned status words, timeline, and share text.

    The reporter sees only their own report, only their assigned polling unit,
    and never any reporter or observer identity. Demo rows are hidden here
    (they are served by GET /demo/reports/{id}/status).
    """
    report = session.get(Report, id)
    if not report or report.is_demo:
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")

    viewer_id = UUID(str(current_user.id))
    if report.reporter_id != viewer_id and current_user.role != "admin":
        raise ApiError(
            403,
            "NOT_REPORT_OWNER",
            "You can only follow your own report.",
        )
    return build_status_view(session, report, lang)


def build_photo_verify(
    id: UUID, session: SessionDep, *, require_demo: bool
) -> PhotoVerifyOut:
    """Stored facts about a report photo. Never returns a photo URL or any identity."""
    report = _get_report(session, id)
    if (
        not report
        or report.is_demo != require_demo
        or (require_demo and report.demo_cleared_at is not None)
    ):
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")
    if not report.photo_sha256:
        raise ApiError(404, "NO_PHOTO", "This report has no photo.")

    media = session.exec(
        select(ReportMedia).where(
            ReportMedia.report_id == id, ReportMedia.file_type == "photo"
        )
    ).first()

    blur_status: PhotoBlurStatus
    if not report.photo_blurred_url:
        blur_status = "not_processed"
    elif report.unblurred_face_index is not None:
        blur_status = "one_face_unblurred"
    elif report.faces_blurred_count > 0:
        blur_status = "faces_blurred"
    else:
        blur_status = "no_face_blurred"

    return PhotoVerifyOut(
        report_id=report.id,
        photo_sha256=report.photo_sha256,
        blur_status=blur_status,
        faces_blurred_count=report.faces_blurred_count,
        gps_stripped=report.photo_exif_stripped,
        public_can_see_photo=report.photo_blurred_url is not None,
        uploaded_at=media.created_at if media else report.created_at,
        polling_unit_name=report.polling_unit_name,
        polling_unit_code=report.polling_unit_code,
        category=cast(ProblemCategory, report.category),
        is_demo=report.is_demo,
    )


@router.get("/{id}/photo-verify", response_model=PhotoVerifyOut)
async def get_photo_verify(
    id: UUID,
    session: SessionDep,
    current_user: ObserverOrAdminUser,  # noqa: ARG001
) -> PhotoVerifyOut:
    """Show stored photo facts (SHA-256, blur, GPS, upload time). Observer/admin only."""
    return build_photo_verify(id, session, require_demo=False)


def toggle_report_witness_record(
    id: UUID,
    session: SessionDep,
    *,
    current_user: UserOut,
    require_demo: bool | None = None,
) -> WitnessToggleResponse:
    """Toggle 'I saw it too' for an authenticated caller; count-only evidence, never triggers alert."""
    report = _get_report(session, id)
    if not report:
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")
    if require_demo is False and report.is_demo:
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")
    if require_demo is True and (not report.is_demo or report.demo_cleared_at is not None):
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")

    if report.status in ("rejected", "rejection_pending_review"):
        raise ApiError(
            409,
            "INVALID_STATUS_TRANSITION",
            "Witness reports cannot be added to rejected reports.",
        )

    actor_uuid = ensure_user_row(session, current_user)
    existing = session.exec(
        select(ReportWitness).where(
            ReportWitness.report_id == report.id,
            ReportWitness.user_id == actor_uuid,
        )
    ).first()

    if existing is not None:
        session.delete(existing)
        witnessed_by_me = False
        action: AuditAction = "WITNESS_REMOVED"
    else:
        session.add(
            ReportWitness(
                report_id=report.id,
                user_id=actor_uuid,
                is_demo=report.is_demo,
            )
        )
        witnessed_by_me = True
        action = "WITNESS_ADDED"

    session.flush()
    new_count = int(
        session.exec(
            select(func.count(col(ReportWitness.id))).where(
                ReportWitness.report_id == report.id
            )
        ).one()
    )

    audit_entry = append_audit_entry(
        session,
        report_id=report.id,
        actor_id=actor_uuid,
        action=action,
        data=f"witness_count={new_count}",
    )
    session.commit()

    return WitnessToggleResponse(
        report_id=report.id,
        witness_count=new_count,
        witnessed_by_me=witnessed_by_me,
        audit_hash=audit_entry.hash,
    )


@router.post("/{id}/witness", response_model=WitnessToggleResponse)
@limiter.limit("30/minute")
async def toggle_report_witness(
    request: Request,  # noqa: ARG001
    id: UUID,
    session: SessionDep,
    current_user: CurrentUser,
) -> WitnessToggleResponse:
    """Toggle 'I saw it too' for an authenticated voter/observer (never triggers alert)."""
    return toggle_report_witness_record(
        id,
        session,
        current_user=current_user,
        require_demo=False,
    )


@router.get("/{id}/evidence-pack", tags=["Admin"], response_model=EvidencePackOut)
async def export_evidence_pack(
    id: UUID,
    session: SessionDep,
    current_user: AdminUser,
    response: Response,
) -> EvidencePackOut:
    """Admin-only downloadable evidence pack (report + SHA-256 + confirmations + notice check + audit log)."""
    report = _get_report(session, id)
    if not report or report.is_demo:
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")

    admin_uuid = ensure_user_row(session, current_user)
    append_audit_entry(
        session,
        report_id=id,
        actor_id=admin_uuid,
        action="EVIDENCE_EXPORTED",
        data=report.photo_sha256 or "no-photo",
    )
    session.commit()

    detail = build_report_detail(id, session, include_original=True)
    integrity = verify_audit_chain(session)
    response.headers["Content-Disposition"] = (
        f'attachment; filename="pollsentry-evidence-{id}.json"'
    )

    return EvidencePackOut(
        exported_at=datetime.now(timezone.utc),
        exported_by=admin_uuid,
        report=detail.report,
        confirmations=detail.confirmations,
        notice_check=detail.notice_check,
        alert=detail.alert,
        all_clear=detail.all_clear,
        media=detail.media,
        audit_log=detail.audit_log,
        audit_chain_integrity=AuditIntegrityOut(
            status="VALID" if integrity.status == "VALID" else "COMPROMISED",
            checked_count=integrity.checked_count,
            head_hash=integrity.head_hash,
            broken_entry_id=integrity.broken_entry_id,
        ),
    )


def _apply_duplicate_confirm_links(
    session: SessionDep,
    *,
    primary_report: Report,
    confirmer_uuid: UUID,
    blocked_sibling_ids: set[UUID],
) -> tuple[list[UUID], list[UUID]]:
    """Mark eligible open sibling reports in the same incident cluster as matched-confirmed.

    Never adds extra Confirmation rows (1 observer = 1 confirmation) and strictly
    skips any sibling created by or previously reviewed by the same person.
    """
    _, by_report = group_reports_into_incidents(
        session,
        is_demo=primary_report.is_demo,
        polling_unit_code=primary_report.polling_unit_code,
        category=cast(ProblemCategory, primary_report.category),
    )
    inc = by_report.get(primary_report.id)
    if inc is None:
        return [], []

    sibling_ids = [rid for rid in inc.report_ids if rid != primary_report.id]
    if not sibling_ids:
        return [], []

    siblings = session.exec(
        select(Report).where(col(Report.id).in_(sibling_ids))
    ).all()
    matched_ids: list[UUID] = []
    skipped_self_ids: list[UUID] = []
    for sib in siblings:
        if sib.status != "reported":
            continue
        if sib.reporter_id == confirmer_uuid or sib.id in blocked_sibling_ids:
            skipped_self_ids.append(sib.id)
            continue
        sib_reviews = session.exec(
            select(RejectionReview).where(RejectionReview.report_id == sib.id)
        ).all()
        if any(
            confirmer_uuid in (r.rejected_by_observer_id, r.reviewed_by_observer_id)
            for r in sib_reviews
        ):
            skipped_self_ids.append(sib.id)
            continue
        sib.status = "confirmed"
        sib.matched_report_id = primary_report.id
        session.add(sib)
        append_audit_entry(
            session,
            report_id=sib.id,
            actor_id=confirmer_uuid,
            action="DUPLICATE_CONFIRMED",
            data=f"matched_to={primary_report.id}",
        )
        matched_ids.append(sib.id)
    return matched_ids, skipped_self_ids


def confirm_report_record(
    id: UUID,
    session: SessionDep,
    *,
    current_user: UserOut,
    payload: ConfirmReportRequest | None = None,
    require_demo: bool = False,
    idempotency_key: str | None = None,
    blocked_sibling_ids: set[UUID] | None = None,
) -> ConfirmReportResponse:
    """Confirm a report as a second, different observer (never the original reporter)."""
    confirmer_uuid = ensure_user_row(session, current_user)
    scope = (
        f"POST:/demo/reports/{id}/confirm"
        if require_demo
        else f"POST:/reports/{id}/confirm"
    )
    req_hash = compute_request_hash(
        {
            "report_id": str(id),
            "note": payload.note.strip() if payload and payload.note else None,
            "match_duplicates": bool(payload and payload.match_duplicates),
        }
    )
    if idempotency_key:
        replay = lookup_idempotent_replay(
            session,
            scope=scope,
            actor_id=confirmer_uuid,
            key=idempotency_key,
            request_hash=req_hash,
        )
        if replay is not None:
            return cast(ConfirmReportResponse, replay)

    report = _get_report(session, id, lock=True)
    if (
        not report
        or report.is_demo != require_demo
        or (require_demo and report.demo_cleared_at is not None)
    ):
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")

    if confirmer_uuid == report.reporter_id:
        raise ApiError(
            403,
            "SELF_CONFIRMATION_FORBIDDEN",
            "A different observer must confirm this report. You cannot confirm your own report.",
        )

    if report.status in ("alerted", "rejected", "rejection_pending_review"):
        raise ApiError(
            409,
            "INVALID_STATUS_TRANSITION",
            f"Cannot confirm a report with status '{report.status}'.",
        )

    prior_reviews = session.exec(
        select(RejectionReview).where(RejectionReview.report_id == id)
    ).all()
    for rev in prior_reviews:
        if confirmer_uuid in (
            rev.rejected_by_observer_id,
            rev.reviewed_by_observer_id,
        ):
            raise ApiError(
                403,
                "ALREADY_ACTED_ON_REPORT",
                "An observer who rejected or reviewed this report cannot confirm it.",
            )

    duplicate = session.exec(
        select(Confirmation).where(
            Confirmation.report_id == id,
            Confirmation.confirmer_id == confirmer_uuid,
        )
    ).first()
    if duplicate:
        raise ApiError(
            409,
            "DUPLICATE_CONFIRMATION",
            "You have already confirmed this report.",
        )

    confirmation = Confirmation(
        report_id=id,
        confirmer_id=confirmer_uuid,
        note=payload.note.strip() if payload and payload.note else None,
        created_at=datetime.now(timezone.utc),
    )
    session.add(confirmation)
    report.status = "confirmed"
    session.add(report)
    session.flush()

    audit_entry = append_audit_entry(
        session,
        report_id=id,
        actor_id=confirmer_uuid,
        action="REPORT_CONFIRMED",
        data=str(confirmation.id),
    )
    if payload and payload.match_duplicates:
        _apply_duplicate_confirm_links(
            session,
            primary_report=report,
            confirmer_uuid=confirmer_uuid,
            blocked_sibling_ids=blocked_sibling_ids or set(),
        )
    session.commit()
    session.refresh(confirmation)

    response_model = ConfirmReportResponse(
        report_id=id,
        status="confirmed",
        confirmation=ConfirmationOut(
            id=confirmation.id,
            report_id=confirmation.report_id,
            confirmer_id=confirmation.confirmer_id,
            note=confirmation.note,
            created_at=confirmation.created_at,
        ),
        audit_hash=audit_entry.hash,
    )
    return cast(
        ConfirmReportResponse,
        save_idempotent_response(
            session,
            scope=scope,
            actor_id=confirmer_uuid,
            key=idempotency_key,
            request_hash=req_hash,
            status_code=200,
            response_model=response_model,
            resource_id=id,
            is_demo=require_demo,
        ),
    )


async def _blocked_same_person_sibling_ids(
    session: SessionDep,
    supabase_client: SupabaseClientDep,
    *,
    report: Report,
    observer: UserOut,
    device_id: DeviceId,
) -> set[UUID]:
    _, by_report = group_reports_into_incidents(
        session,
        is_demo=report.is_demo,
        polling_unit_code=report.polling_unit_code,
        category=cast(ProblemCategory, report.category),
    )
    inc = by_report.get(report.id)
    if inc is None:
        return set()
    sibling_ids = [rid for rid in inc.report_ids if rid != report.id]
    if not sibling_ids:
        return set()
    blocked: set[UUID] = set()
    for sib in session.exec(select(Report).where(col(Report.id).in_(sibling_ids))).all():
        if await is_same_person_for_report(
            session,
            supabase_client,
            report=sib,
            observer=observer,
            device_id=device_id,
        ):
            blocked.add(sib.id)
    return blocked


@router.post(
    "/{id}/confirm",
    tags=["Confirm & Notice Check"],
    response_model=ConfirmReportResponse,
)
async def confirm_report(
    id: UUID,
    session: SessionDep,
    current_user: ObserverUser,
    supabase_client: SupabaseClientDep,
    payload: ConfirmReportRequest | None = None,
    x_device_id: DeviceId = None,
    idempotency_key: IdempotencyKeyHeader = None,
) -> ConfirmReportResponse:
    """Confirm a report as a second, different observer (never the original reporter)."""
    resolved_key = normalize_idempotency_key(idempotency_key)
    await ensure_different_person(
        session,
        supabase_client,
        report_id=id,
        observer=current_user,
        device_id=x_device_id,
    )
    blocked_siblings: set[UUID] = set()
    if payload and payload.match_duplicates:
        target = _get_report(session, id)
        if target is not None and not target.is_demo:
            blocked_siblings = await _blocked_same_person_sibling_ids(
                session,
                supabase_client,
                report=target,
                observer=current_user,
                device_id=x_device_id,
            )
    return confirm_report_record(
        id,
        session,
        current_user=current_user,
        payload=payload,
        require_demo=False,
        idempotency_key=resolved_key,
        blocked_sibling_ids=blocked_siblings,
    )


def build_duplicate_candidates(
    id: UUID,
    session: SessionDep,
    *,
    current_user: UserOut | None = None,
    require_demo: bool = False,
) -> DuplicateListResponse:
    """List open duplicate reports matching this report's unit + category window (zero PII)."""
    report = _get_report(session, id)
    if (
        not report
        or report.is_demo != require_demo
        or (require_demo and report.demo_cleared_at is not None)
    ):
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")

    _, by_report = group_reports_into_incidents(
        session,
        is_demo=require_demo,
        polling_unit_code=report.polling_unit_code,
        category=cast(ProblemCategory, report.category),
    )
    inc = by_report.get(report.id)
    if inc is None:
        return DuplicateListResponse(
            report_id=report.id,
            incident_key=f"{report.polling_unit_code}::{report.category}::1",
            report_count=1,
            confirmed_count=0,
            danger_level="Unconfirmed",
            items=[],
            total=0,
        )

    sibling_ids = [rid for rid in inc.report_ids if rid != report.id]
    siblings = (
        session.exec(
            select(Report)
            .where(col(Report.id).in_(sibling_ids))
            .order_by(col(Report.created_at).asc())
        ).all()
        if sibling_ids
        else []
    )
    viewer_uuid = UUID(current_user.id) if current_user else None
    is_obs = bool(current_user and current_user.role == "observer")
    items: list[DuplicateCandidateOut] = []
    for sib in siblings:
        eligible = True
        reason: str | None = None
        if not is_obs:
            eligible = False
            reason = "Only an accredited observer can confirm."
        elif sib.status in ("confirmed", "alerted", "rejected", "rejection_pending_review"):
            eligible = False
            reason = f"Already {sib.status}."
        elif viewer_uuid is not None and sib.reporter_id == viewer_uuid:
            eligible = False
            reason = "Cannot confirm your own report."
        items.append(
            DuplicateCandidateOut(
                report_id=sib.id,
                polling_unit_name=sib.polling_unit_name,
                polling_unit_code=sib.polling_unit_code,
                category=cast(ProblemCategory, sib.category),
                severity=cast(Severity, sib.severity),
                status=cast(ReportStatus, sib.status),
                what_happened=sib.what_happened,
                matched_report_id=sib.matched_report_id,
                eligible_to_confirm=eligible,
                ineligible_reason=reason,
                created_at=sib.created_at,
            )
        )
    return DuplicateListResponse(
        report_id=report.id,
        incident_key=inc.incident_key,
        report_count=inc.report_count,
        confirmed_count=inc.confirmed_count,
        danger_level=inc.danger_level,
        items=items,
        total=len(items),
    )


@router.get(
    "/{id}/duplicates",
    tags=["Confirm & Notice Check"],
    response_model=DuplicateListResponse,
)
async def list_report_duplicates(
    id: UUID,
    session: SessionDep,
    current_user: OptionalUser = None,
) -> DuplicateListResponse:
    """List duplicate sibling reports for the same unit + category window (zero PII)."""
    return build_duplicate_candidates(
        id, session, current_user=current_user, require_demo=False
    )


def match_confirm_report_record(
    id: UUID,
    session: SessionDep,
    *,
    current_user: UserOut,
    payload: MatchConfirmRequest | None = None,
    require_demo: bool = False,
    idempotency_key: str | None = None,
    blocked_sibling_ids: set[UUID] | None = None,
) -> MatchConfirmResponse:
    """Confirm a report once and match-confirm all eligible duplicate siblings cleanly."""
    confirmer_uuid = ensure_user_row(session, current_user)
    scope = (
        f"POST:/demo/reports/{id}/match-confirm"
        if require_demo
        else f"POST:/reports/{id}/match-confirm"
    )
    req_hash = compute_request_hash(
        {
            "report_id": str(id),
            "note": payload.note.strip() if payload and payload.note else None,
        }
    )
    if idempotency_key:
        replay = lookup_idempotent_replay(
            session,
            scope=scope,
            actor_id=confirmer_uuid,
            key=idempotency_key,
            request_hash=req_hash,
        )
        if replay is not None:
            return cast(MatchConfirmResponse, replay)

    report = _get_report(session, id, lock=True)
    if (
        not report
        or report.is_demo != require_demo
        or (require_demo and report.demo_cleared_at is not None)
    ):
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")

    if confirmer_uuid == report.reporter_id:
        raise ApiError(
            403,
            "SELF_CONFIRMATION_FORBIDDEN",
            "A different observer must confirm this report. You cannot confirm your own report.",
        )

    if report.status in ("alerted", "rejected", "rejection_pending_review"):
        raise ApiError(
            409,
            "INVALID_STATUS_TRANSITION",
            f"Cannot confirm a report with status '{report.status}'.",
        )

    prior_reviews = session.exec(
        select(RejectionReview).where(RejectionReview.report_id == id)
    ).all()
    for rev in prior_reviews:
        if confirmer_uuid in (
            rev.rejected_by_observer_id,
            rev.reviewed_by_observer_id,
        ):
            raise ApiError(
                403,
                "ALREADY_ACTED_ON_REPORT",
                "An observer who rejected or reviewed this report cannot confirm it.",
            )

    duplicate = session.exec(
        select(Confirmation).where(
            Confirmation.report_id == id,
            Confirmation.confirmer_id == confirmer_uuid,
        )
    ).first()
    if duplicate:
        raise ApiError(
            409,
            "DUPLICATE_CONFIRMATION",
            "You have already confirmed this report.",
        )

    confirmation = Confirmation(
        report_id=id,
        confirmer_id=confirmer_uuid,
        note=payload.note.strip() if payload and payload.note else None,
        created_at=datetime.now(timezone.utc),
    )
    session.add(confirmation)
    report.status = "confirmed"
    session.add(report)
    session.flush()

    audit_entry = append_audit_entry(
        session,
        report_id=id,
        actor_id=confirmer_uuid,
        action="REPORT_CONFIRMED",
        data=str(confirmation.id),
    )
    matched_ids, skipped_self_ids = _apply_duplicate_confirm_links(
        session,
        primary_report=report,
        confirmer_uuid=confirmer_uuid,
        blocked_sibling_ids=blocked_sibling_ids or set(),
    )
    session.commit()
    session.refresh(confirmation)

    _, by_report = group_reports_into_incidents(
        session,
        is_demo=require_demo,
        polling_unit_code=report.polling_unit_code,
        category=cast(ProblemCategory, report.category),
    )
    inc = by_report.get(report.id)
    response_model = MatchConfirmResponse(
        report_id=id,
        status="confirmed",
        confirmation=ConfirmationOut(
            id=confirmation.id,
            report_id=confirmation.report_id,
            confirmer_id=confirmation.confirmer_id,
            note=confirmation.note,
            created_at=confirmation.created_at,
        ),
        matched_report_ids=matched_ids,
        skipped_self_reported_ids=skipped_self_ids,
        incident_key=(
            inc.incident_key
            if inc
            else f"{report.polling_unit_code}::{report.category}::1"
        ),
        confirmed_count=inc.confirmed_count if inc else 1,
        danger_level=inc.danger_level if inc else "Low",
        audit_hash=audit_entry.hash,
    )
    return cast(
        MatchConfirmResponse,
        save_idempotent_response(
            session,
            scope=scope,
            actor_id=confirmer_uuid,
            key=idempotency_key,
            request_hash=req_hash,
            status_code=200,
            response_model=response_model,
            resource_id=id,
            is_demo=require_demo,
        ),
    )


@router.post(
    "/{id}/match-confirm",
    tags=["Confirm & Notice Check"],
    response_model=MatchConfirmResponse,
)
async def match_confirm_report(
    id: UUID,
    session: SessionDep,
    current_user: ObserverUser,
    supabase_client: SupabaseClientDep,
    payload: MatchConfirmRequest | None = None,
    x_device_id: DeviceId = None,
    idempotency_key: IdempotencyKeyHeader = None,
) -> MatchConfirmResponse:
    """Confirm a report and link matching unconfirmed duplicates (two-person rule enforced on every report)."""
    resolved_key = normalize_idempotency_key(idempotency_key)
    await ensure_different_person(
        session,
        supabase_client,
        report_id=id,
        observer=current_user,
        device_id=x_device_id,
    )
    target = _get_report(session, id)
    blocked_siblings = (
        await _blocked_same_person_sibling_ids(
            session,
            supabase_client,
            report=target,
            observer=current_user,
            device_id=x_device_id,
        )
        if target is not None and not target.is_demo
        else set()
    )
    return match_confirm_report_record(
        id,
        session,
        current_user=current_user,
        payload=payload,
        require_demo=False,
        idempotency_key=resolved_key,
        blocked_sibling_ids=blocked_siblings,
    )


def recheck_report_record(
    id: UUID,
    payload: RecheckRequest,
    session: SessionDep,
    *,
    current_user: UserOut,
    require_demo: bool = False,
    idempotency_key: str | None = None,
) -> RecheckOut:
    """Record a different observer's freshness recheck on an active or ageing report."""
    observer_uuid = ensure_user_row(session, current_user)
    scope = (
        f"POST:/demo/reports/{id}/recheck"
        if require_demo
        else f"POST:/reports/{id}/recheck"
    )
    note_clean = payload.note.strip() if payload.note and payload.note.strip() else None
    req_hash = compute_request_hash(
        {"report_id": str(id), "outcome": payload.outcome, "note": note_clean}
    )
    if idempotency_key:
        replay = lookup_idempotent_replay(
            session,
            scope=scope,
            actor_id=observer_uuid,
            key=idempotency_key,
            request_hash=req_hash,
        )
        if replay is not None:
            return cast(RecheckOut, replay)

    report = _get_report(session, id, lock=True)
    if (
        not report
        or report.is_demo != require_demo
        or (require_demo and report.demo_cleared_at is not None)
    ):
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")

    if observer_uuid == report.reporter_id:
        raise ApiError(
            403,
            "SELF_CONFIRMATION_FORBIDDEN",
            "A different observer must recheck this report. You cannot recheck your own report.",
        )

    if report.status in ("rejected", "rejection_pending_review"):
        raise ApiError(
            409,
            "INVALID_STATUS_TRANSITION",
            f"Cannot recheck a report with status '{report.status}'.",
        )

    now = datetime.now(timezone.utc)
    recheck = ReportRecheck(
        report_id=id,
        observer_id=observer_uuid,
        outcome=payload.outcome,
        note=note_clean,
        is_demo=report.is_demo,
        created_at=now,
    )
    session.add(recheck)
    report.recheck_status = payload.outcome
    report.recheck_count += 1
    report.last_rechecked_at = now
    session.add(report)
    session.flush()

    audit_entry = append_audit_entry(
        session,
        report_id=id,
        actor_id=observer_uuid,
        action="REPORT_RECHECKED",
        data=f"outcome={payload.outcome}",
    )
    has_all_clear = (
        session.exec(select(AllClear.id).where(AllClear.report_id == id)).first()
        is not None
    )
    freshness = compute_freshness(
        status=report.status,
        has_all_clear=has_all_clear,
        last_activity_at=now,
        recheck_status=report.recheck_status,
        now=now,
    )
    session.commit()
    session.refresh(recheck)

    response_model = RecheckOut(
        id=recheck.id,
        report_id=recheck.report_id,
        observer_id=recheck.observer_id,
        outcome=payload.outcome,
        note=recheck.note,
        freshness_status=freshness.freshness_status,
        recheck_count=report.recheck_count,
        created_at=recheck.created_at,
        audit_hash=audit_entry.hash,
    )
    return cast(
        RecheckOut,
        save_idempotent_response(
            session,
            scope=scope,
            actor_id=observer_uuid,
            key=idempotency_key,
            request_hash=req_hash,
            status_code=200,
            response_model=response_model,
            resource_id=recheck.id,
            is_demo=require_demo,
        ),
    )


@router.post(
    "/{id}/recheck",
    tags=["Confirm & Notice Check"],
    response_model=RecheckOut,
)
async def recheck_report(
    id: UUID,
    payload: RecheckRequest,
    session: SessionDep,
    current_user: ObserverUser,
    supabase_client: SupabaseClientDep,
    x_device_id: DeviceId = None,
    idempotency_key: IdempotencyKeyHeader = None,
) -> RecheckOut:
    """Record a site recheck by a different observer (resets freshness timer; never auto-confirms)."""
    resolved_key = normalize_idempotency_key(idempotency_key)
    await ensure_different_person(
        session,
        supabase_client,
        report_id=id,
        observer=current_user,
        device_id=x_device_id,
    )
    return recheck_report_record(
        id,
        payload,
        session,
        current_user=current_user,
        require_demo=False,
        idempotency_key=resolved_key,
    )


def correct_report_record(
    id: UUID,
    payload: CorrectionRequest,
    session: SessionDep,
    *,
    current_user: UserOut,
    require_demo: bool = False,
    idempotency_key: str | None = None,
) -> CorrectionOut:
    """Apply a factual correction while preserving immutable history and re-syncing published alerts."""
    actor_uuid = ensure_user_row(session, current_user)
    scope = (
        f"POST:/demo/reports/{id}/correct"
        if require_demo
        else f"POST:/reports/{id}/correct"
    )
    cleaned_reason = payload.reason.strip()
    cleaned_pu = (
        payload.polling_unit_code.strip()
        if payload.polling_unit_code is not None
        else None
    )
    cleaned_what = (
        payload.what_happened.strip()
        if payload.what_happened is not None
        else None
    )
    req_hash = compute_request_hash(
        {
            "report_id": str(id),
            "category": payload.category,
            "severity": payload.severity,
            "polling_unit_code": cleaned_pu,
            "what_happened": cleaned_what,
            "reason": cleaned_reason,
        }
    )
    if idempotency_key:
        replay = lookup_idempotent_replay(
            session,
            scope=scope,
            actor_id=actor_uuid,
            key=idempotency_key,
            request_hash=req_hash,
        )
        if replay is not None:
            return cast(CorrectionOut, replay)

    report = _get_report(session, id, lock=True)
    if (
        not report
        or report.is_demo != require_demo
        or (require_demo and report.demo_cleared_at is not None)
    ):
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")

    if actor_uuid == report.reporter_id:
        raise ApiError(
            403,
            "SELF_CONFIRMATION_FORBIDDEN",
            "A different observer must correct this report. You cannot correct your own report.",
        )

    if report.status in ("rejected", "rejection_pending_review"):
        raise ApiError(
            409,
            "INVALID_STATUS_TRANSITION",
            f"Cannot correct a report with status '{report.status}'.",
        )

    prev_cat = cast(ProblemCategory, report.category)
    prev_sev = cast(Severity, report.severity)
    prev_pu_code = report.polling_unit_code
    prev_what = report.what_happened

    new_cat = payload.category or prev_cat
    new_sev = payload.severity or prev_sev
    new_pu_code = prev_pu_code
    new_pu_name = report.polling_unit_name
    new_lga = report.lga
    new_state = report.state
    new_lat = report.latitude
    new_lng = report.longitude

    if cleaned_pu is not None and cleaned_pu != prev_pu_code:
        pu = session.exec(
            select(PollingUnit).where(PollingUnit.code == cleaned_pu)
        ).first()
        if not pu:
            raise ApiError(404, "POLLING_UNIT_NOT_FOUND", "Polling unit not found.")
        new_pu_code = pu.code
        new_pu_name = pu.name
        new_lga = pu.lga
        new_state = pu.state
        new_lat = pu.latitude
        new_lng = pu.longitude

    new_what = cleaned_what if cleaned_what is not None else prev_what

    alert_row = session.exec(select(Alert).where(Alert.report_id == id)).first()
    if alert_row is not None and new_cat == "fake_inec_notice":
        matched_nc = session.exec(
            select(NoticeCheck)
            .where(NoticeCheck.report_id == id)
            .order_by(col(NoticeCheck.checked_at).desc())
        ).first()
        if not matched_nc or matched_nc.result != "matched":
            raise ApiError(
                409,
                "FAKE_NOTICE_UNVERIFIED",
                "Cannot change an alerted report to fake_inec_notice without a matched notice check.",
            )

    now = datetime.now(timezone.utc)
    report.category = new_cat
    report.severity = new_sev
    report.polling_unit_code = new_pu_code
    report.polling_unit_name = new_pu_name
    report.lga = new_lga
    report.state = new_state
    report.latitude = new_lat
    report.longitude = new_lng
    report.what_happened = new_what
    report.correction_status = "corrected"
    report.correction_count += 1
    report.last_corrected_at = now
    report.last_correction_reason = cleaned_reason
    session.add(report)

    alert_updated = False
    if alert_row is not None and (
        new_cat != prev_cat or new_pu_code != prev_pu_code
    ):
        updated_translations = build_alert_translations(new_pu_name, new_cat)
        alert_row.pidgin_text = updated_translations.pcm
        alert_row.hausa_text = updated_translations.ha
        alert_row.yoruba_text = updated_translations.yo
        alert_row.igbo_text = updated_translations.ig
        alert_row.english_text = updated_translations.en
        session.add(alert_row)
        alert_updated = True

    all_clear_row = session.exec(
        select(AllClear).where(AllClear.report_id == id)
    ).first()
    if all_clear_row is not None and new_pu_code != prev_pu_code:
        updated_ac = build_all_clear_translations(new_pu_name)
        all_clear_row.pidgin_text = updated_ac.pcm
        all_clear_row.hausa_text = updated_ac.ha
        all_clear_row.yoruba_text = updated_ac.yo
        all_clear_row.igbo_text = updated_ac.ig
        all_clear_row.english_text = updated_ac.en
        session.add(all_clear_row)

    audit_entry = append_audit_entry(
        session,
        report_id=id,
        actor_id=actor_uuid,
        action="REPORT_CORRECTED",
        data=f"cat={prev_cat}->{new_cat}|sev={prev_sev}->{new_sev}|pu={new_pu_code}",
    )
    corr = ReportCorrection(
        report_id=id,
        corrected_by_id=actor_uuid,
        previous_category=prev_cat,
        new_category=new_cat,
        previous_severity=prev_sev,
        new_severity=new_sev,
        previous_polling_unit_code=prev_pu_code,
        new_polling_unit_code=new_pu_code,
        previous_what_happened=prev_what if cleaned_what is not None else None,
        new_what_happened=cleaned_what,
        reason=cleaned_reason,
        audit_hash=audit_entry.hash,
        is_demo=report.is_demo,
        created_at=now,
    )
    session.add(corr)
    session.commit()
    session.refresh(corr)

    response_model = CorrectionOut(
        id=corr.id,
        report_id=corr.report_id,
        corrected_by_id=corr.corrected_by_id,
        previous_category=prev_cat,
        new_category=new_cat,
        previous_severity=prev_sev,
        new_severity=new_sev,
        previous_polling_unit_code=prev_pu_code,
        new_polling_unit_code=new_pu_code,
        previous_what_happened=corr.previous_what_happened,
        new_what_happened=corr.new_what_happened,
        reason=corr.reason,
        alert_updated=alert_updated,
        audit_hash=corr.audit_hash,
        created_at=corr.created_at,
    )
    return cast(
        CorrectionOut,
        save_idempotent_response(
            session,
            scope=scope,
            actor_id=actor_uuid,
            key=idempotency_key,
            request_hash=req_hash,
            status_code=200,
            response_model=response_model,
            resource_id=corr.id,
            is_demo=require_demo,
        ),
    )


@router.post(
    "/{id}/correct",
    tags=["Confirm & Notice Check"],
    response_model=CorrectionOut,
)
async def correct_report(
    id: UUID,
    payload: CorrectionRequest,
    session: SessionDep,
    current_user: ObserverOrAdminUser,
    supabase_client: SupabaseClientDep,
    x_device_id: DeviceId = None,
    idempotency_key: IdempotencyKeyHeader = None,
) -> CorrectionOut:
    """Correct factual fields on a report/alert with immutable history (different person only)."""
    resolved_key = normalize_idempotency_key(idempotency_key)
    await ensure_different_person(
        session,
        supabase_client,
        report_id=id,
        observer=current_user,
        device_id=x_device_id,
    )
    return correct_report_record(
        id,
        payload,
        session,
        current_user=current_user,
        require_demo=False,
        idempotency_key=resolved_key,
    )


def run_notice_check_record(
    id: UUID,
    session: SessionDep,
    *,
    current_user: UserOut,
    payload: NoticeCheckRequest | None = None,
    require_demo: bool = False,
    idempotency_key: str | None = None,
) -> NoticeCheckOut:
    """Compare report text against seeded INEC notices; never invent a match."""
    actor_uuid = ensure_user_row(session, current_user)
    scope = (
        f"POST:/demo/reports/{id}/notice-check"
        if require_demo
        else f"POST:/reports/{id}/notice-check"
    )
    req_hash = compute_request_hash(
        {
            "report_id": str(id),
            "text_override": payload.text_override if payload else None,
        }
    )
    if idempotency_key:
        replay = lookup_idempotent_replay(
            session,
            scope=scope,
            actor_id=actor_uuid,
            key=idempotency_key,
            request_hash=req_hash,
        )
        if replay is not None:
            return cast(NoticeCheckOut, replay)

    report = _get_report(session, id)
    if not report or report.is_demo != require_demo or (require_demo and report.demo_cleared_at is not None):
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")

    text_to_check = (
        payload.text_override
        if payload and payload.text_override is not None
        else report.what_happened
    ).strip()

    if not text_to_check and not report.photo_url:
        raise ApiError(
            422,
            "NO_NOTICE_CONTENT",
            "No report text or notice image is available to check against official notices.",
        )

    matched = match_official_notice(session, text_to_check)
    result = "matched" if matched else "unverified"
    checked_at = datetime.now(timezone.utc)

    check_row = NoticeCheck(
        report_id=id,
        notice_id=matched.id if matched else None,
        result=result,
        checked_at=checked_at,
    )
    session.add(check_row)

    audit_entry = append_audit_entry(
        session,
        report_id=id,
        actor_id=actor_uuid,
        action="NOTICE_CHECKED",
        data=result,
    )
    session.commit()
    session.refresh(check_row)
    source_url, source_domain = recorded_source(matched)

    response_model = NoticeCheckOut(
        id=check_row.id,
        report_id=check_row.report_id,
        result="matched" if matched else "unverified",
        notice_id=matched.id if matched else None,
        notice_title=matched.title if matched else None,
        source_url=source_url,
        source_domain=source_domain,
        checked_at=check_row.checked_at,
        audit_hash=audit_entry.hash,
    )
    return cast(
        NoticeCheckOut,
        save_idempotent_response(
            session,
            scope=scope,
            actor_id=actor_uuid,
            key=idempotency_key,
            request_hash=req_hash,
            status_code=200,
            response_model=response_model,
            resource_id=check_row.id,
            is_demo=require_demo,
        ),
    )


@router.post(
    "/{id}/notice-check",
    tags=["Confirm & Notice Check"],
    response_model=NoticeCheckOut,
)
async def run_notice_check(
    id: UUID,
    session: SessionDep,
    current_user: ObserverOrAdminUser,
    payload: NoticeCheckRequest | None = None,
    idempotency_key: IdempotencyKeyHeader = None,
) -> NoticeCheckOut:
    """Compare report text against seeded INEC notices; never invent a match."""
    resolved_key = normalize_idempotency_key(idempotency_key)
    return run_notice_check_record(
        id,
        session,
        current_user=current_user,
        payload=payload,
        require_demo=False,
        idempotency_key=resolved_key,
    )


def reject_report_record(
    id: UUID,
    payload: RejectReportRequest,
    session: SessionDep,
    *,
    current_user: UserOut,
    require_demo: bool = False,
) -> RejectReportResponse:
    """Reject a fake or invalid report as a different observer with a reason."""
    report = _get_report(session, id, lock=True)
    if not report or report.is_demo != require_demo or (require_demo and report.demo_cleared_at is not None):
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")

    rejector_uuid = ensure_user_row(session, current_user)
    if rejector_uuid == report.reporter_id:
        raise ApiError(
            403,
            "SELF_CONFIRMATION_FORBIDDEN",
            "A different observer must review this report. You cannot reject your own report.",
        )

    if report.status in ("alerted", "rejected", "rejection_pending_review"):
        raise ApiError(
            409,
            "INVALID_STATUS_TRANSITION",
            f"Cannot reject a report with status '{report.status}'.",
        )

    reason = payload.reason.strip()
    rejected_at = datetime.now(timezone.utc)
    report.status = "rejection_pending_review"
    report.rejection_reason = reason
    session.add(report)
    session.add(
        RejectionReview(
            report_id=id,
            rejected_by_observer_id=rejector_uuid,
            rejection_reason=reason,
            rejected_at=rejected_at,
        )
    )
    session.flush()

    audit_entry = append_audit_entry(
        session,
        report_id=id,
        actor_id=rejector_uuid,
        action="REPORT_REJECTED",
        data=reason[:250],
    )
    session.commit()

    return RejectReportResponse(
        report_id=id,
        status="rejection_pending_review",
        reason=reason,
        rejected_by=rejector_uuid,
        audit_hash=audit_entry.hash,
    )


@router.post(
    "/{id}/reject",
    tags=["Confirm & Notice Check"],
    response_model=RejectReportResponse,
)
async def reject_report(
    id: UUID,
    payload: RejectReportRequest,
    session: SessionDep,
    current_user: ObserverUser,
    supabase_client: SupabaseClientDep,
    x_device_id: DeviceId = None,
) -> RejectReportResponse:
    """Reject a fake or invalid report as a different observer with a reason."""
    await ensure_different_person(
        session,
        supabase_client,
        report_id=id,
        observer=current_user,
        device_id=x_device_id,
    )
    return reject_report_record(
        id, payload, session, current_user=current_user, require_demo=False
    )


@router.post(
    "/{id}/review-rejection",
    tags=["Confirm & Notice Check"],
    response_model=ReviewRejectionResponse,
)
@limiter.limit("10/minute")
async def review_rejection(
    request: Request,  # noqa: ARG001
    id: UUID,
    payload: ReviewRejectionRequest,
    session: SessionDep,
    current_user: ObserverUser,
    supabase_client: SupabaseClientDep,
    x_device_id: DeviceId = None,
) -> ReviewRejectionResponse:
    """Second observer reviews an Observer 1 rejection (agree or overturn)."""
    await ensure_different_person(
        session,
        supabase_client,
        report_id=id,
        observer=current_user,
        device_id=x_device_id,
    )
    reviewer_account = ensure_user_account(session, current_user)
    if not reviewer_account.can_second_review:
        raise ApiError(
            403,
            "SECOND_REVIEW_FORBIDDEN",
            "Only observers with second-review permission can review rejections.",
        )

    report = _get_report(session, id, lock=True)
    if not report:
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")

    if report.status != "rejection_pending_review":
        raise ApiError(
            409,
            "INVALID_STATUS_TRANSITION",
            f"Report status is '{report.status}', not 'rejection_pending_review'.",
        )

    pending_review = session.exec(
        select(RejectionReview)
        .where(
            RejectionReview.report_id == id,
            col(RejectionReview.reviewed_at).is_(None),
        )
        .order_by(col(RejectionReview.rejected_at).desc())
    ).first()
    if not pending_review:
        raise ApiError(
            409,
            "PENDING_REJECTION_MISSING",
            "No open rejection record found for this report.",
        )

    reviewer_uuid = reviewer_account.id
    if reviewer_uuid == pending_review.rejected_by_observer_id:
        raise ApiError(
            403,
            "SELF_REVIEW_FORBIDDEN",
            "Observer 1 cannot review their own rejection.",
        )

    if reviewer_uuid == report.reporter_id:
        raise ApiError(
            403,
            "REPORTER_REVIEW_FORBIDDEN",
            "The original reporter cannot review a rejection of their own report.",
        )

    reviewed_at = datetime.now(timezone.utc)
    note = payload.note.strip() if payload.note else None

    pending_review.reviewed_by_observer_id = reviewer_uuid
    pending_review.review_decision = payload.decision
    pending_review.review_note = note
    pending_review.reviewed_at = reviewed_at
    session.add(pending_review)

    if payload.decision == "agree":
        report.status = "rejected"
    else:
        report.status = "reported"
        report.rejection_reason = None
    session.add(report)
    session.flush()

    audit_entry = append_audit_entry(
        session,
        report_id=id,
        actor_id=reviewer_uuid,
        action="REJECTION_REVIEWED",
        data=f"decision={payload.decision}|reviewer={reviewer_uuid}|note={note or ''}"[:250],
    )
    session.commit()
    session.refresh(pending_review)

    return ReviewRejectionResponse(
        report_id=id,
        status=cast(ReportStatus, report.status),
        review=_to_rejection_review_out(pending_review),
        audit_hash=audit_entry.hash,
    )


@router.post(
    "/{id}/unblur-suspect",
    tags=["Confirm & Notice Check"],
    response_model=UnblurSuspectResponse,
)
async def unblur_suspect(
    id: UUID,
    payload: UnblurSuspectRequest,
    session: SessionDep,
    current_user: ObserverUser,
    storage: StorageDep,
) -> UnblurSuspectResponse:
    """Allow confirming observer to unblur ONLY one alleged suspect face (bystanders stay blurred)."""
    report = _get_report(session, id)
    if not report:
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")

    if report.status not in ("confirmed", "alerted"):
        raise ApiError(
            409,
            "REPORT_NOT_CONFIRMED",
            "An alleged suspect can only be unblurred after the report is confirmed.",
        )

    observer_uuid = ensure_user_row(session, current_user)
    confirmation = session.exec(
        select(Confirmation).where(
            Confirmation.report_id == id,
            Confirmation.confirmer_id == observer_uuid,
        )
    ).first()
    if not confirmation:
        raise ApiError(
            403,
            "CONFIRMER_REQUIRED",
            "Only an observer who confirmed this report may unblur an alleged suspect.",
        )

    if report.unblurred_face_index is not None:
        raise ApiError(
            409,
            "SUSPECT_ALREADY_UNBLURRED",
            "Only one alleged suspect face can be unblurred per report.",
        )

    if not report.photo_url or report.faces_blurred_count <= 0:
        raise ApiError(
            409,
            "NO_BLURRED_FACES",
            "This report does not have a photo with blurred faces.",
        )

    raw_bytes = await storage.read_media_bytes(report.photo_url)
    if raw_bytes is None:
        raise ApiError(
            409,
            "PHOTO_SOURCE_UNAVAILABLE",
            "Original photo bytes could not be loaded for selective unblurring.",
        )

    try:
        rendered_bytes, _ = render_unblurred_suspect_photo(
            raw_bytes, face_index=payload.face_index
        )
    except IndexError as exc:
        raise ApiError(422, "INVALID_FACE_INDEX", str(exc)) from exc

    digest_prefix = (report.photo_sha256 or "photo")[:12]
    suspect_url = await storage.save_bytes(
        report_id=str(id),
        file_type="photo",
        filename=f"suspect-{digest_prefix}-{payload.face_index}.jpg",
        content=rendered_bytes,
        content_type="image/jpeg",
    )

    reason = payload.reason.strip()
    unblurred_at = datetime.now(timezone.utc)
    report.photo_blurred_url = suspect_url
    report.unblurred_face_index = payload.face_index
    report.unblur_reason = reason
    report.unblurred_by_observer_id = observer_uuid
    report.unblurred_at = unblurred_at
    session.add(report)
    session.flush()

    audit_entry = append_audit_entry(
        session,
        report_id=id,
        actor_id=observer_uuid,
        action="SUSPECT_UNBLURRED",
        data=f"face_index={payload.face_index}|observer={observer_uuid}|reason={reason}"[:250],
    )
    session.commit()

    return UnblurSuspectResponse(
        report_id=id,
        unblurred_face_index=payload.face_index,
        suspect_label="alleged",
        reason=reason,
        unblurred_by=observer_uuid,
        unblurred_at=unblurred_at,
        photo_blurred_url=suspect_url,
        audit_hash=audit_entry.hash,
    )


def create_alert_record(
    id: UUID,
    session: SessionDep,
    *,
    current_user: UserOut,
    payload: CreateAlertRequest | None = None,
    require_demo: bool = False,
    idempotency_key: str | None = None,
) -> AlertRecordOut:
    """Create a calm voter alert ONLY if confirmed AND notice check satisfies rules."""
    actor_uuid = ensure_user_row(session, current_user)
    scope = (
        f"POST:/demo/reports/{id}/alert"
        if require_demo
        else f"POST:/reports/{id}/alert"
    )
    req_hash = compute_request_hash(
        {
            "report_id": str(id),
            "action_guidance": payload.action_guidance if payload else None,
        }
    )
    if idempotency_key:
        replay = lookup_idempotent_replay(
            session,
            scope=scope,
            actor_id=actor_uuid,
            key=idempotency_key,
            request_hash=req_hash,
        )
        if replay is not None:
            return cast(AlertRecordOut, replay)

    report = _get_report(session, id)
    if not report or report.is_demo != require_demo or (require_demo and report.demo_cleared_at is not None):
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")

    existing_alert = session.exec(
        select(Alert).where(Alert.report_id == id)
    ).first()
    if report.status == "alerted" or existing_alert is not None:
        raise ApiError(
            409,
            "ALERT_ALREADY_EXISTS",
            "An alert has already been sent for this report.",
        )

    if report.status in ("rejected", "rejection_pending_review"):
        raise ApiError(
            409,
            "INVALID_STATUS_TRANSITION",
            f"This report has status '{report.status}' and cannot trigger an alert.",
        )

    if report.status != "confirmed":
        raise ApiError(
            409,
            "ALERT_BEFORE_CONFIRM",
            "Alert cannot be sent before an observer confirms this report.",
        )

    notice_check = session.exec(
        select(NoticeCheck)
        .where(NoticeCheck.report_id == id)
        .order_by(col(NoticeCheck.checked_at).desc())
    ).first()
    if not notice_check:
        raise ApiError(
            409,
            "NOTICE_CHECK_REQUIRED",
            "Notice check must be run before sending an alert.",
        )

    if report.category == "fake_inec_notice" and notice_check.result != "matched":
        raise ApiError(
            409,
            "FAKE_NOTICE_UNVERIFIED",
            "A fake_inec_notice report requires a matched official notice check before sending an alert.",
        )

    translations = build_alert_translations(
        report.polling_unit_name,
        report.category,
        payload.action_guidance if payload else None,
    )
    audio_urls: dict[str, str | None] = {
        "pcm": None,
        "ha": None,
        "yo": None,
        "ig": None,
        "en": None,
    }
    created_at = datetime.now(timezone.utc)

    alert_row = Alert(
        report_id=id,
        pidgin_text=translations.pcm,
        hausa_text=translations.ha,
        yoruba_text=translations.yo,
        igbo_text=translations.ig,
        english_text=translations.en,
        audio_urls=audio_urls,
        created_at=created_at,
    )
    session.add(alert_row)
    report.status = "alerted"
    session.add(report)
    session.flush()

    append_audit_entry(
        session,
        report_id=id,
        actor_id=actor_uuid,
        action="ALERT_SENT",
        data=str(alert_row.id),
    )
    session.commit()
    session.refresh(alert_row)

    response_model = AlertRecordOut(
        id=alert_row.id,
        report_id=alert_row.report_id,
        status="alerted",
        translations=translations,
        audio_urls=AlertAudioUrls(**audio_urls),
        created_at=alert_row.created_at,
    )
    return cast(
        AlertRecordOut,
        save_idempotent_response(
            session,
            scope=scope,
            actor_id=actor_uuid,
            key=idempotency_key,
            request_hash=req_hash,
            status_code=201,
            response_model=response_model,
            resource_id=alert_row.id,
            is_demo=require_demo,
        ),
    )


@router.post(
    "/{id}/alert",
    tags=["Alerts"],
    status_code=201,
    response_model=AlertRecordOut,
)
async def create_alert(
    id: UUID,
    session: SessionDep,
    current_user: ObserverOrAdminUser,
    payload: CreateAlertRequest | None = None,
    idempotency_key: IdempotencyKeyHeader = None,
) -> AlertRecordOut:
    """Create a calm voter alert ONLY if confirmed AND notice check satisfies rules."""
    resolved_key = normalize_idempotency_key(idempotency_key)
    return create_alert_record(
        id,
        session,
        current_user=current_user,
        payload=payload,
        require_demo=False,
        idempotency_key=resolved_key,
    )


def create_all_clear_record(
    id: UUID,
    session: SessionDep,
    *,
    current_user: UserOut,
    require_demo: bool = False,
    idempotency_key: str | None = None,
) -> AllClearRecordOut:
    """Send an All-Clear message ONLY after an Alert was triggered and by a different observer."""
    sender_uuid = ensure_user_row(session, current_user)
    scope = (
        f"POST:/demo/reports/{id}/all-clear"
        if require_demo
        else f"POST:/reports/{id}/all-clear"
    )
    req_hash = compute_request_hash({"report_id": str(id)})
    if idempotency_key:
        replay = lookup_idempotent_replay(
            session,
            scope=scope,
            actor_id=sender_uuid,
            key=idempotency_key,
            request_hash=req_hash,
        )
        if replay is not None:
            return cast(AllClearRecordOut, replay)

    report = _get_report(session, id)
    if (
        not report
        or report.is_demo != require_demo
        or (require_demo and report.demo_cleared_at is not None)
    ):
        raise ApiError(404, "REPORT_NOT_FOUND", "Report not found.")

    if sender_uuid == report.reporter_id:
        raise ApiError(
            403,
            "SELF_ALL_CLEAR_FORBIDDEN",
            "A different observer must send the All-Clear. You cannot send an All-Clear for your own report.",
        )

    existing_alert = session.exec(
        select(Alert).where(Alert.report_id == id)
    ).first()
    if report.status != "alerted" or existing_alert is None:
        raise ApiError(
            409,
            "ALL_CLEAR_BEFORE_ALERT",
            "An All-Clear can only be sent after an Alert has been published for this report.",
        )

    existing_all_clear = session.exec(
        select(AllClear).where(AllClear.report_id == id)
    ).first()
    if existing_all_clear is not None:
        raise ApiError(
            409,
            "ALL_CLEAR_ALREADY_EXISTS",
            "An All-Clear has already been sent for this report.",
        )

    translations = build_all_clear_translations(report.polling_unit_name)
    created_at = datetime.now(timezone.utc)
    all_clear_id = uuid4()

    audit_entry = append_audit_entry(
        session,
        report_id=id,
        actor_id=sender_uuid,
        action="ALL_CLEAR_SENT",
        data=str(all_clear_id),
    )

    all_clear_row = AllClear(
        id=all_clear_id,
        report_id=id,
        sent_by_observer_id=sender_uuid,
        pidgin_text=translations.pcm,
        hausa_text=translations.ha,
        yoruba_text=translations.yo,
        igbo_text=translations.ig,
        english_text=translations.en,
        audit_hash=audit_entry.hash,
        created_at=created_at,
    )
    session.add(all_clear_row)
    session.commit()
    session.refresh(all_clear_row)

    response_model = AllClearRecordOut(
        id=all_clear_row.id,
        report_id=all_clear_row.report_id,
        sent_by_observer_id=all_clear_row.sent_by_observer_id,
        translations=translations,
        created_at=all_clear_row.created_at,
        audit_hash=all_clear_row.audit_hash,
    )
    return cast(
        AllClearRecordOut,
        save_idempotent_response(
            session,
            scope=scope,
            actor_id=sender_uuid,
            key=idempotency_key,
            request_hash=req_hash,
            status_code=201,
            response_model=response_model,
            resource_id=all_clear_row.id,
            is_demo=require_demo,
        ),
    )


@router.post(
    "/{id}/all-clear",
    tags=["Alerts"],
    status_code=201,
    response_model=AllClearRecordOut,
)
async def create_all_clear(
    id: UUID,
    session: SessionDep,
    current_user: ObserverUser,
    supabase_client: SupabaseClientDep,
    x_device_id: DeviceId = None,
    idempotency_key: IdempotencyKeyHeader = None,
) -> AllClearRecordOut:
    """Publish a calm All-Clear message for a resolved alerted report (different observer only)."""
    resolved_key = normalize_idempotency_key(idempotency_key)
    await ensure_different_person(
        session,
        supabase_client,
        report_id=id,
        observer=current_user,
        device_id=x_device_id,
    )
    return create_all_clear_record(
        id,
        session,
        current_user=current_user,
        require_demo=False,
        idempotency_key=resolved_key,
    )

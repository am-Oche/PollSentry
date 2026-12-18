from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.auth import UserOut

ProblemCategory = Literal[
    "vote_buying",
    "violence_intimidation",
    "missing_materials",
    "late_start",
    "fake_inec_notice",
    "other",
]
Severity = Literal["low", "medium", "high", "critical"]
ReportStatus = Literal[
    "reported",
    "confirmed",
    "alerted",
    "rejection_pending_review",
    "rejected",
]
NoticeCheckStatus = Literal["not_run", "matched", "unverified"]
MediaFileType = Literal["photo", "video", "voice"]
DangerLevel = Literal["Unconfirmed", "Low", "Medium", "High", "Critical"]
AuditAction = Literal[
    "REPORT_CREATED",
    "REPORT_CONFIRMED",
    "REPORT_REJECTED",
    "REPORT_WITHDRAWN",
    "REJECTION_REVIEWED",
    "SECOND_REVIEW_UPDATED",
    "SUSPECT_UNBLURRED",
    "NOTICE_CHECKED",
    "ALERT_SENT",
    "ALL_CLEAR_SENT",
    "WITNESS_ADDED",
    "WITNESS_REMOVED",
    "OBSERVER_CHECKED_IN",
    "OBSERVER_CHECKED_OUT",
    "EVIDENCE_EXPORTED",
    "OBSERVER_APPROVED",
    "OBSERVER_DECLINED",
]


class MapPin(BaseModel):
    """Matches #/components/schemas/MapPin in openapi.yaml."""

    latitude: float
    longitude: float
    status: ReportStatus
    severity: Severity


class ReportMediaOut(BaseModel):
    """Matches #/components/schemas/ReportMedia in openapi.yaml."""

    id: UUID
    file_type: MediaFileType
    playback_url: str
    sha256: str | None = None
    created_at: datetime


PhotoBlurStatus = Literal[
    "faces_blurred", "one_face_unblurred", "no_face_blurred", "not_processed"
]


class PhotoVerifyOut(BaseModel):
    """Matches #/components/schemas/PhotoVerifyOut (no photo URL, no reporter/observer identity)."""

    report_id: UUID
    photo_sha256: str
    blur_status: PhotoBlurStatus
    faces_blurred_count: int
    gps_stripped: bool
    public_can_see_photo: bool
    uploaded_at: datetime
    polling_unit_name: str
    polling_unit_code: str
    category: ProblemCategory
    is_demo: bool


class ReportSummary(BaseModel):
    """Matches #/components/schemas/ReportSummary in openapi.yaml (no reporter PII)."""

    id: UUID
    reporter_id: UUID | None = None  # observer/admin or own report; hidden if anonymous
    is_anonymous: bool = False
    polling_unit_name: str
    polling_unit_code: str
    lga: str
    state: str
    latitude: float
    longitude: float
    what_happened: str
    category: ProblemCategory
    severity: Severity
    status: ReportStatus
    rejection_reason: str | None = None
    photo_sha256: str | None = None
    photo_url: str | None = None
    photo_blurred_url: str | None = None
    photo_original_url: str | None = None
    faces_blurred_count: int = 0
    photo_exif_stripped: bool = False
    photo_size_kb_before: int | None = None
    photo_size_kb_after: int | None = None
    unblurred_face_index: int | None = None
    unblur_reason: str | None = None
    unblurred_at: datetime | None = None
    suspect_label: Literal["alleged"] | None = None
    video_url: str | None = None
    voice_url: str | None = None
    is_demo: bool = False
    has_all_clear: bool = False
    confirmation_count: int = 0
    confirmed_at: datetime | None = None
    witness_count: int = 0
    witnessed_by_me: bool = False
    notice_check_status: NoticeCheckStatus = "not_run"
    created_at: datetime


class CreateReportResponse(BaseModel):
    """Matches #/components/schemas/CreateReportResponse in openapi.yaml."""

    report: ReportSummary
    pin: MapPin
    withdraw_code: str  # shown once to the reporter; only its hash is stored


class WithdrawReportRequest(BaseModel):
    """Matches #/components/schemas/WithdrawReportRequest in openapi.yaml."""

    code: str = Field(min_length=1, max_length=64)


class WithdrawReportResponse(BaseModel):
    """Matches #/components/schemas/WithdrawReportResponse in openapi.yaml."""

    report_id: UUID
    status: Literal["withdrawn"] = "withdrawn"
    audit_hash: str


class ReportListResponse(BaseModel):
    """Matches #/components/schemas/ReportListResponse in openapi.yaml."""

    items: list[ReportSummary]
    total: int


class ConfirmationOut(BaseModel):
    """Matches #/components/schemas/Confirmation in openapi.yaml."""

    id: UUID
    report_id: UUID
    confirmer_id: UUID | None = None  # observer/admin only
    note: str | None = None
    created_at: datetime


class ConfirmReportRequest(BaseModel):
    """Matches #/components/schemas/ConfirmReportRequest in openapi.yaml."""

    note: str | None = Field(default=None, max_length=500)


class ConfirmReportResponse(BaseModel):
    """Matches #/components/schemas/ConfirmReportResponse in openapi.yaml."""

    report_id: UUID
    status: ReportStatus
    confirmation: ConfirmationOut
    audit_hash: str


class RejectReportRequest(BaseModel):
    """Matches #/components/schemas/RejectReportRequest in openapi.yaml."""

    reason: str = Field(min_length=3, max_length=500)


class RejectReportResponse(BaseModel):
    """Matches #/components/schemas/RejectReportResponse in openapi.yaml."""

    report_id: UUID
    status: ReportStatus = "rejection_pending_review"
    reason: str
    rejected_by: UUID
    audit_hash: str


class RejectionReviewOut(BaseModel):
    """Second-observer review record for a rejected report."""

    id: UUID
    report_id: UUID
    rejected_by_observer_id: UUID
    rejection_reason: str
    rejected_at: datetime
    reviewed_by_observer_id: UUID | None = None
    review_decision: Literal["agree", "overturn"] | None = None
    review_note: str | None = None
    reviewed_at: datetime | None = None


class PendingRejectionItem(BaseModel):
    """Item returned by GET /reports/rejected-pending-review."""

    report: ReportSummary
    notice_check: "NoticeCheckOut | None" = None
    rejected_by_observer_id: UUID
    rejection_reason: str
    rejected_at: datetime


class PendingRejectionListResponse(BaseModel):
    items: list[PendingRejectionItem]
    total: int


class ReviewRejectionRequest(BaseModel):
    decision: Literal["agree", "overturn"]
    note: str | None = Field(default=None, max_length=500)


class ReviewRejectionResponse(BaseModel):
    report_id: UUID
    status: ReportStatus
    review: RejectionReviewOut
    audit_hash: str


class SecondReviewToggleRequest(BaseModel):
    can_second_review: bool


class SecondReviewToggleResponse(BaseModel):
    user_id: UUID
    can_second_review: bool
    audit_hash: str


class UnblurSuspectRequest(BaseModel):
    face_index: int = Field(default=0, ge=0)
    reason: str = Field(min_length=3, max_length=200)


class UnblurSuspectResponse(BaseModel):
    report_id: UUID
    unblurred_face_index: int
    suspect_label: Literal["alleged"] = "alleged"
    reason: str
    unblurred_by: UUID
    unblurred_at: datetime
    photo_blurred_url: str | None = None
    audit_hash: str


class NoticeCheckRequest(BaseModel):
    """Matches #/components/schemas/NoticeCheckRequest in openapi.yaml."""

    text_override: str | None = None


class NoticeCheckOut(BaseModel):
    """Matches #/components/schemas/NoticeCheckResponse in openapi.yaml."""

    id: UUID
    report_id: UUID
    result: Literal["matched", "unverified"]
    notice_id: UUID | None = None
    notice_title: str | None = None
    source_url: str | None = None
    source_domain: str | None = None
    checked_at: datetime
    audit_hash: str | None = None


class AlertTranslations(BaseModel):
    pcm: str
    ha: str
    yo: str
    ig: str
    en: str


class AlertAudioUrls(BaseModel):
    pcm: str | None = None
    ha: str | None = None
    yo: str | None = None
    ig: str | None = None
    en: str | None = None


AlertLang = Literal["pcm", "ha", "yo", "ig", "en"]


class CreateAlertRequest(BaseModel):
    """Matches #/components/schemas/CreateAlertRequest in openapi.yaml."""

    action_guidance: str | None = None


class AlertRecordOut(BaseModel):
    """Matches #/components/schemas/AlertRecord in openapi.yaml."""

    id: UUID
    report_id: UUID
    status: ReportStatus
    translations: AlertTranslations
    audio_urls: AlertAudioUrls
    created_at: datetime


class AllClearRecordOut(BaseModel):
    """Matches #/components/schemas/AllClearRecord in openapi.yaml."""

    id: UUID
    report_id: UUID
    sent_by_observer_id: UUID | None = None  # observer/admin only
    translations: AlertTranslations
    created_at: datetime
    audit_hash: str


class PublicAlert(BaseModel):
    """Matches #/components/schemas/PublicAlert in openapi.yaml (no reporter PII)."""

    id: UUID
    report_id: UUID
    polling_unit_name: str
    polling_unit_code: str
    lga: str
    state: str
    category: ProblemCategory
    severity: Severity
    alert_type: Literal["alert", "all_clear"] = "alert"
    lang: AlertLang
    text: str
    audio_url: str | None = None
    photo_url: str | None = None
    unblurred_face_index: int | None = None
    suspect_label: Literal["alleged"] | None = None
    witness_count: int = 0
    witnessed_by_me: bool = False
    report_count: int = 1
    confirmed_count: int = 0
    danger_level: DangerLevel = "Unconfirmed"
    confirmed_at: datetime | None = None
    created_at: datetime


class AlertListResponse(BaseModel):
    """Matches #/components/schemas/AlertListResponse in openapi.yaml."""

    items: list[PublicAlert]
    total: int
    lang: AlertLang


class AuditLogOut(BaseModel):
    """Matches #/components/schemas/AuditLogEntry in openapi.yaml."""

    id: UUID
    report_id: UUID | None = None
    actor_id: UUID | None = None  # observer/admin only
    action: AuditAction
    previous_hash: str
    hash: str
    created_at: datetime


class ReportDetail(BaseModel):
    """Matches #/components/schemas/ReportDetail in openapi.yaml."""

    report: ReportSummary
    confirmations: list[ConfirmationOut]
    notice_check: NoticeCheckOut | None = None
    alert: AlertRecordOut | None = None
    all_clear: AllClearRecordOut | None = None
    media: list[ReportMediaOut]
    audit_log: list[AuditLogOut]


class AdminReportListResponse(BaseModel):
    """Admin dashboard list with status breakdown."""

    items: list[ReportSummary]
    total: int
    status_counts: dict[str, int]


class AuditIntegrityOut(BaseModel):
    status: Literal["VALID", "COMPROMISED"]
    checked_count: int
    head_hash: str | None = None
    broken_entry_id: str | None = None


class EvidencePackOut(BaseModel):
    """Downloadable admin evidence pack for a single report."""

    exported_at: datetime
    exported_by: UUID
    report: ReportSummary
    confirmations: list[ConfirmationOut]
    notice_check: NoticeCheckOut | None = None
    alert: AlertRecordOut | None = None
    all_clear: AllClearRecordOut | None = None
    media: list[ReportMediaOut]
    audit_log: list[AuditLogOut]
    audit_chain_integrity: AuditIntegrityOut


class DemoResetResponse(BaseModel):
    """Response from POST /demo/reset."""

    ok: bool = True
    reports_seeded: int
    alerts_seeded: int
    demo_voter: UserOut
    demo_observer: UserOut


class WitnessToggleResponse(BaseModel):
    """Count-only witness toggle result matching #/components/schemas/WitnessToggleResponse."""

    report_id: UUID
    witness_count: int
    witnessed_by_me: bool
    audit_hash: str


class IncidentSummary(BaseModel):
    """Grouped duplicate reports at one polling unit + category + time window (no reporter PII)."""

    incident_key: str
    primary_report_id: UUID
    report_ids: list[UUID]
    polling_unit_name: str
    polling_unit_code: str
    lga: str
    state: str
    latitude: float
    longitude: float
    category: ProblemCategory
    severity: Severity
    status: ReportStatus
    what_happened: str
    photo_url: str | None = None
    voice_url: str | None = None
    is_demo: bool = False
    report_count: int = 1
    confirmed_count: int = 0
    danger_level: DangerLevel = "Unconfirmed"
    witness_count: int = 0
    witnessed_by_me: bool = False
    notice_check_status: NoticeCheckStatus = "not_run"
    has_all_clear: bool = False
    confirmed_at: datetime | None = None
    first_reported_at: datetime
    last_reported_at: datetime


class IncidentListResponse(BaseModel):
    """Matches #/components/schemas/IncidentListResponse in openapi.yaml."""

    items: list[IncidentSummary]
    total: int


FollowStatus = Literal[
    "waiting_confirmation",
    "confirmed",
    "alert_sent",
    "all_clear",
    "rejected",
    "withdrawn",
]
FollowStepKey = Literal[
    "received",
    "waiting_confirmation",
    "confirmed",
    "alert_sent",
    "all_clear",
]
StepState = Literal["done", "current", "todo"]


class FollowLabels(BaseModel):
    """DRAFT plain words for one follow step in five languages (server-owned)."""

    en: str
    pcm: str
    ha: str
    yo: str
    ig: str


class FollowStep(BaseModel):
    """One step of the reporter's own follow timeline (no PII)."""

    key: FollowStepKey
    state: StepState
    labels: FollowLabels


class MyReportStatusOut(BaseModel):
    """Reporter-only follow view of one report: status words come from the server.

    Never includes reporter name/phone/email, observer identity, or any other
    report's data.
    """

    report_id: UUID
    polling_unit_name: str
    polling_unit_code: str
    status: FollowStatus
    status_label: FollowLabels
    steps: list[FollowStep]
    labels_draft: bool = True
    share_text: str
    is_demo: bool
    confirmed_at: datetime | None = None
    created_at: datetime

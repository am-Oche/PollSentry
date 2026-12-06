from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

ProblemCategory = Literal[
    "vote_buying",
    "violence_intimidation",
    "missing_materials",
    "late_start",
    "fake_inec_notice",
    "other",
]
Severity = Literal["low", "medium", "high", "critical"]
ReportStatus = Literal["reported", "confirmed", "alerted", "rejected"]
NoticeCheckStatus = Literal["not_run", "matched", "unverified"]
MediaFileType = Literal["photo", "video", "voice"]
AuditAction = Literal[
    "REPORT_CREATED",
    "REPORT_CONFIRMED",
    "REPORT_REJECTED",
    "NOTICE_CHECKED",
    "ALERT_SENT",
    "EVIDENCE_EXPORTED",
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


class ReportSummary(BaseModel):
    """Matches #/components/schemas/ReportSummary in openapi.yaml (no reporter PII)."""

    id: UUID
    reporter_id: UUID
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
    video_url: str | None = None
    voice_url: str | None = None
    confirmation_count: int = 0
    notice_check_status: NoticeCheckStatus = "not_run"
    created_at: datetime


class CreateReportResponse(BaseModel):
    """Matches #/components/schemas/CreateReportResponse in openapi.yaml."""

    report: ReportSummary
    pin: MapPin


class ReportListResponse(BaseModel):
    """Matches #/components/schemas/ReportListResponse in openapi.yaml."""

    items: list[ReportSummary]
    total: int


class ConfirmationOut(BaseModel):
    """Matches #/components/schemas/Confirmation in openapi.yaml."""

    id: UUID
    report_id: UUID
    confirmer_id: UUID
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
    status: Literal["rejected"] = "rejected"
    reason: str
    rejected_by: UUID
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
    checked_at: datetime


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
    lang: AlertLang
    text: str
    audio_url: str | None = None
    created_at: datetime


class AlertListResponse(BaseModel):
    """Matches #/components/schemas/AlertListResponse in openapi.yaml."""

    items: list[PublicAlert]
    total: int
    lang: AlertLang


class AuditLogOut(BaseModel):
    """Matches #/components/schemas/AuditLogEntry in openapi.yaml."""

    id: UUID
    report_id: UUID
    actor_id: UUID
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
    media: list[ReportMediaOut]
    audit_log: list[AuditLogOut]
    audit_chain_integrity: AuditIntegrityOut

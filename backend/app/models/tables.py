import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import JSON, Column, DateTime, Text, UniqueConstraint
from sqlmodel import Field, SQLModel


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class UserAccount(SQLModel, table=True):
    """1. users — mirrors Supabase Auth users with PollSentry role."""

    __tablename__ = "users"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    email: str = Field(unique=True, index=True, max_length=255)
    role: str = Field(default="voter", max_length=32)  # voter | observer | admin
    polling_unit_code: str | None = Field(default=None, max_length=64)
    can_second_review: bool = Field(default=False)
    created_at: datetime = Field(
        default_factory=utc_now,
        sa_column=Column(DateTime(timezone=True), nullable=False),
    )


class Report(SQLModel, table=True):
    """2. reports — incident reports submitted by voters or observers."""

    __tablename__ = "reports"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    reporter_id: uuid.UUID = Field(
        foreign_key="users.id", nullable=False, index=True
    )
    polling_unit_name: str = Field(max_length=255)
    polling_unit_code: str = Field(index=True, max_length=64)
    lga: str = Field(index=True, max_length=120)
    state: str = Field(default="FCT", max_length=64)
    latitude: float
    longitude: float
    what_happened: str = Field(sa_column=Column(Text, nullable=False))
    category: str = Field(index=True, max_length=64)
    severity: str = Field(max_length=32)
    photo_url: str | None = Field(default=None, sa_column=Column(Text, nullable=True))
    photo_blurred_url: str | None = Field(
        default=None, sa_column=Column(Text, nullable=True)
    )
    video_url: str | None = Field(default=None, sa_column=Column(Text, nullable=True))
    voice_url: str | None = Field(default=None, sa_column=Column(Text, nullable=True))
    photo_sha256: str | None = Field(default=None, max_length=64)
    faces_blurred_count: int = Field(default=0)
    photo_exif_stripped: bool = Field(default=False)
    photo_size_kb_before: int | None = Field(default=None)
    photo_size_kb_after: int | None = Field(default=None)
    unblurred_face_index: int | None = Field(default=None)
    unblur_reason: str | None = Field(
        default=None, sa_column=Column(Text, nullable=True)
    )
    unblurred_by_observer_id: uuid.UUID | None = Field(
        default=None, foreign_key="users.id", nullable=True, index=True
    )
    unblurred_at: datetime | None = Field(
        default=None, sa_column=Column(DateTime(timezone=True), nullable=True)
    )
    status: str = Field(default="reported", index=True, max_length=32)
    rejection_reason: str | None = Field(
        default=None, sa_column=Column(Text, nullable=True)
    )
    # Anonymous: reporter_id is kept only to stop self-confirmation, never returned by the API.
    is_anonymous: bool = Field(default=False)
    withdraw_code_hash: str | None = Field(default=None, index=True, max_length=64)
    matched_report_id: uuid.UUID | None = Field(
        default=None,
        foreign_key="reports.id",
        nullable=True,
        index=True,
        ondelete="SET NULL",
    )
    recheck_status: str = Field(default="none", max_length=32)  # none | still_active | could_not_verify | resolved
    recheck_count: int = Field(default=0)
    last_rechecked_at: datetime | None = Field(
        default=None, sa_column=Column(DateTime(timezone=True), nullable=True)
    )
    correction_status: str = Field(default="none", max_length=32)  # none | corrected
    correction_count: int = Field(default=0)
    last_corrected_at: datetime | None = Field(
        default=None, sa_column=Column(DateTime(timezone=True), nullable=True)
    )
    last_correction_reason: str | None = Field(
        default=None, sa_column=Column(Text, nullable=True)
    )
    is_demo: bool = Field(default=False, index=True)
    demo_cleared_at: datetime | None = Field(
        default=None, sa_column=Column(DateTime(timezone=True), nullable=True)
    )
    created_at: datetime = Field(
        default_factory=utc_now,
        sa_column=Column(DateTime(timezone=True), nullable=False),
    )


class Confirmation(SQLModel, table=True):
    """3. confirmations — second-observer confirmations (confirmer != reporter)."""

    __tablename__ = "confirmations"
    __table_args__ = (
        UniqueConstraint("report_id", "confirmer_id", name="uq_confirm_report_user"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    report_id: uuid.UUID = Field(
        foreign_key="reports.id", nullable=False, index=True, ondelete="CASCADE"
    )
    confirmer_id: uuid.UUID = Field(
        foreign_key="users.id", nullable=False, index=True
    )
    note: str | None = Field(default=None, sa_column=Column(Text, nullable=True))
    created_at: datetime = Field(
        default_factory=utc_now,
        sa_column=Column(DateTime(timezone=True), nullable=False),
    )


class Notice(SQLModel, table=True):
    """4. notices — verified official INEC notices for Notice Checker."""

    __tablename__ = "notices"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    title: str = Field(max_length=255)
    body_text: str = Field(sa_column=Column(Text, nullable=False))
    source_url: str = Field(sa_column=Column(Text, nullable=False))
    issued_at: datetime = Field(
        default_factory=utc_now,
        sa_column=Column(DateTime(timezone=True), nullable=False),
    )


class NoticeCheck(SQLModel, table=True):
    """5. notice_checks — Notice Checker comparison results (matched or unverified)."""

    __tablename__ = "notice_checks"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    report_id: uuid.UUID = Field(
        foreign_key="reports.id", nullable=False, index=True, ondelete="CASCADE"
    )
    notice_id: uuid.UUID | None = Field(
        default=None, foreign_key="notices.id", nullable=True, index=True
    )
    result: str = Field(max_length=32)  # matched | unverified
    checked_at: datetime = Field(
        default_factory=utc_now,
        sa_column=Column(DateTime(timezone=True), nullable=False),
    )


class Alert(SQLModel, table=True):
    """6. alerts — calm voter alerts created only after confirmation + notice check."""

    __tablename__ = "alerts"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    report_id: uuid.UUID = Field(
        foreign_key="reports.id",
        nullable=False,
        unique=True,
        index=True,
        ondelete="CASCADE",
    )
    pidgin_text: str = Field(sa_column=Column(Text, nullable=False))
    hausa_text: str = Field(sa_column=Column(Text, nullable=False))
    yoruba_text: str = Field(sa_column=Column(Text, nullable=False))
    igbo_text: str = Field(sa_column=Column(Text, nullable=False))
    english_text: str = Field(sa_column=Column(Text, nullable=False))
    audio_urls: dict[str, Any] = Field(
        default_factory=dict,
        sa_column=Column(JSON, nullable=False),
    )
    created_at: datetime = Field(
        default_factory=utc_now,
        sa_column=Column(DateTime(timezone=True), nullable=False),
    )


class AllClear(SQLModel, table=True):
    """11. all_clears — calm resolution notices sent after an alerted incident is resolved."""

    __tablename__ = "all_clears"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    report_id: uuid.UUID = Field(
        foreign_key="reports.id",
        nullable=False,
        unique=True,
        index=True,
        ondelete="CASCADE",
    )
    sent_by_observer_id: uuid.UUID = Field(
        foreign_key="users.id",
        nullable=False,
        index=True,
    )
    pidgin_text: str = Field(sa_column=Column(Text, nullable=False))
    hausa_text: str = Field(sa_column=Column(Text, nullable=False))
    yoruba_text: str = Field(sa_column=Column(Text, nullable=False))
    igbo_text: str = Field(sa_column=Column(Text, nullable=False))
    english_text: str = Field(sa_column=Column(Text, nullable=False))
    audit_hash: str = Field(max_length=128)
    created_at: datetime = Field(
        default_factory=utc_now,
        sa_column=Column(DateTime(timezone=True), nullable=False),
    )


class ObserverCheckIn(SQLModel, table=True):
    """12. observer_checkins — accredited observer arrival & departure at polling units."""

    __tablename__ = "observer_checkins"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    observer_id: uuid.UUID = Field(
        foreign_key="users.id", nullable=False, index=True
    )
    polling_unit_code: str = Field(index=True, max_length=64)
    polling_unit_name: str = Field(max_length=255)
    latitude: float | None = Field(default=None)
    longitude: float | None = Field(default=None)
    checked_in_at: datetime = Field(
        default_factory=utc_now,
        sa_column=Column(DateTime(timezone=True), nullable=False),
    )
    checked_out_at: datetime | None = Field(
        default=None,
        sa_column=Column(DateTime(timezone=True), nullable=True, index=True),
    )
    is_demo: bool = Field(default=False, index=True)
    demo_cleared_at: datetime | None = Field(
        default=None, sa_column=Column(DateTime(timezone=True), nullable=True)
    )


class ReportWitness(SQLModel, table=True):
    """13. report_witnesses — 'I saw it too' toggles (evidence count only, never auto-confirms)."""

    __tablename__ = "report_witnesses"
    __table_args__ = (
        UniqueConstraint("report_id", "user_id", name="uq_witness_report_user"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    report_id: uuid.UUID = Field(
        foreign_key="reports.id", nullable=False, index=True, ondelete="CASCADE"
    )
    user_id: uuid.UUID = Field(
        foreign_key="users.id", nullable=False, index=True
    )
    is_demo: bool = Field(default=False, index=True)
    created_at: datetime = Field(
        default_factory=utc_now,
        sa_column=Column(DateTime(timezone=True), nullable=False),
    )


class AllGoodTap(SQLModel, table=True):
    """14. all_good_taps — 'All good here' + queue length (count only, never alerts)."""

    __tablename__ = "all_good_taps"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="users.id", nullable=False, index=True)
    polling_unit_code: str = Field(index=True, max_length=64)
    queue: str = Field(max_length=16)  # short | medium | long
    is_demo: bool = Field(default=False, index=True)
    created_at: datetime = Field(
        default_factory=utc_now,
        sa_column=Column(DateTime(timezone=True), nullable=False, index=True),
    )


class AuditLog(SQLModel, table=True):
    """7. audit_log — append-only hash-chained audit trail."""

    __tablename__ = "audit_log"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    report_id: uuid.UUID | None = Field(
        default=None,
        foreign_key="reports.id",
        nullable=True,
        index=True,
        ondelete="CASCADE",
    )
    actor_id: uuid.UUID = Field(
        foreign_key="users.id", nullable=False, index=True
    )
    action: str = Field(max_length=64)
    event_data: str = Field(default="", max_length=255)
    previous_hash: str = Field(max_length=128)
    hash: str = Field(max_length=128)
    created_at: datetime = Field(
        default_factory=utc_now,
        sa_column=Column(DateTime(timezone=True), nullable=False),
    )


class PollingUnit(SQLModel, table=True):
    """8. polling_units — seeded demo list for search-as-you-type."""

    __tablename__ = "polling_units"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    name: str = Field(max_length=255)
    code: str = Field(unique=True, index=True, max_length=64)
    lga: str = Field(index=True, max_length=120)
    state: str = Field(default="FCT", max_length=64)
    latitude: float
    longitude: float


class ReportMedia(SQLModel, table=True):
    """9. report_media — evidence media metadata and SHA-256 fingerprints."""

    __tablename__ = "report_media"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    report_id: uuid.UUID = Field(
        foreign_key="reports.id", nullable=False, index=True, ondelete="CASCADE"
    )
    file_type: str = Field(max_length=32)  # photo | video | voice
    file_url: str = Field(sa_column=Column(Text, nullable=False))
    sha256: str | None = Field(default=None, max_length=64)
    created_at: datetime = Field(
        default_factory=utc_now,
        sa_column=Column(DateTime(timezone=True), nullable=False),
    )


class RejectionReview(SQLModel, table=True):
    """10. rejection_reviews — second-observer review of Observer 1 rejections."""

    __tablename__ = "rejection_reviews"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    report_id: uuid.UUID = Field(
        foreign_key="reports.id", nullable=False, index=True, ondelete="CASCADE"
    )
    rejected_by_observer_id: uuid.UUID = Field(
        foreign_key="users.id", nullable=False, index=True
    )
    rejection_reason: str = Field(sa_column=Column(Text, nullable=False))
    rejected_at: datetime = Field(
        default_factory=utc_now,
        sa_column=Column(DateTime(timezone=True), nullable=False),
    )
    reviewed_by_observer_id: uuid.UUID | None = Field(
        default=None, foreign_key="users.id", nullable=True, index=True
    )
    review_decision: str | None = Field(default=None, max_length=32)  # agree | overturn
    review_note: str | None = Field(
        default=None, sa_column=Column(Text, nullable=True)
    )
    reviewed_at: datetime | None = Field(
        default=None, sa_column=Column(DateTime(timezone=True), nullable=True)
    )


class IdempotencyRecord(SQLModel, table=True):
    """15. idempotency_keys — persists offline retry keys to prevent duplicate mutations."""

    __tablename__ = "idempotency_keys"
    __table_args__ = (
        UniqueConstraint(
            "scope",
            "actor_id",
            "idempotency_key",
            name="uq_idempotency_scope_actor_key",
        ),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    scope: str = Field(index=True, max_length=128)
    actor_id: uuid.UUID = Field(
        foreign_key="users.id", nullable=False, index=True
    )
    idempotency_key: str = Field(index=True, max_length=128)
    request_hash: str = Field(max_length=64)
    response_status: int
    response_body: dict[str, Any] = Field(
        default_factory=dict,
        sa_column=Column(JSON, nullable=False),
    )
    resource_id: uuid.UUID | None = Field(default=None, index=True)
    is_demo: bool = Field(default=False, index=True)
    created_at: datetime = Field(
        default_factory=utc_now,
        sa_column=Column(DateTime(timezone=True), nullable=False, index=True),
    )


class ReportRecheck(SQLModel, table=True):
    """16. report_rechecks — different-observer freshness rechecks on ongoing/ageing reports."""

    __tablename__ = "report_rechecks"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    report_id: uuid.UUID = Field(
        foreign_key="reports.id", nullable=False, index=True, ondelete="CASCADE"
    )
    observer_id: uuid.UUID = Field(
        foreign_key="users.id", nullable=False, index=True
    )
    outcome: str = Field(max_length=32)  # still_active | could_not_verify | resolved
    note: str | None = Field(default=None, sa_column=Column(Text, nullable=True))
    is_demo: bool = Field(default=False, index=True)
    created_at: datetime = Field(
        default_factory=utc_now,
        sa_column=Column(DateTime(timezone=True), nullable=False, index=True),
    )


class ReportCorrection(SQLModel, table=True):
    """17. report_corrections — immutable correction log when an observer/admin fixes factual fields."""

    __tablename__ = "report_corrections"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    report_id: uuid.UUID = Field(
        foreign_key="reports.id", nullable=False, index=True, ondelete="CASCADE"
    )
    corrected_by_id: uuid.UUID = Field(
        foreign_key="users.id", nullable=False, index=True
    )
    previous_category: str = Field(max_length=64)
    new_category: str = Field(max_length=64)
    previous_severity: str = Field(max_length=32)
    new_severity: str = Field(max_length=32)
    previous_polling_unit_code: str = Field(max_length=64)
    new_polling_unit_code: str = Field(max_length=64)
    previous_what_happened: str | None = Field(
        default=None, sa_column=Column(Text, nullable=True)
    )
    new_what_happened: str | None = Field(
        default=None, sa_column=Column(Text, nullable=True)
    )
    reason: str = Field(sa_column=Column(Text, nullable=False))
    audit_hash: str = Field(max_length=128)
    is_demo: bool = Field(default=False, index=True)
    created_at: datetime = Field(
        default_factory=utc_now,
        sa_column=Column(DateTime(timezone=True), nullable=False, index=True),
    )

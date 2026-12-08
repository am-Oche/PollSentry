"""Add second-observer review flag, rejection_reviews table, and nullable audit report_id

Revision ID: 0002_second_review
Revises: 0001_pollsentry
Create Date: 2026-12-07 19:45:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002_second_review"
down_revision: str | None = "0001_pollsentry"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "can_second_review",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )

    op.alter_column("audit_log", "report_id", nullable=True)

    op.create_table(
        "rejection_reviews",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("report_id", sa.Uuid(), nullable=False),
        sa.Column("rejected_by_observer_id", sa.Uuid(), nullable=False),
        sa.Column("rejection_reason", sa.Text(), nullable=False),
        sa.Column("rejected_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("reviewed_by_observer_id", sa.Uuid(), nullable=True),
        sa.Column("review_decision", sa.String(length=32), nullable=True),
        sa.Column("review_note", sa.Text(), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["rejected_by_observer_id"], ["users.id"]),
        sa.ForeignKeyConstraint(["report_id"], ["reports.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["reviewed_by_observer_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_rejection_reviews_report_id",
        "rejection_reviews",
        ["report_id"],
        unique=False,
    )
    op.create_index(
        "ix_rejection_reviews_rejected_by_observer_id",
        "rejection_reviews",
        ["rejected_by_observer_id"],
        unique=False,
    )
    op.create_index(
        "ix_rejection_reviews_reviewed_by_observer_id",
        "rejection_reviews",
        ["reviewed_by_observer_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        "ix_rejection_reviews_reviewed_by_observer_id",
        table_name="rejection_reviews",
    )
    op.drop_index(
        "ix_rejection_reviews_rejected_by_observer_id",
        table_name="rejection_reviews",
    )
    op.drop_index("ix_rejection_reviews_report_id", table_name="rejection_reviews")
    op.drop_table("rejection_reviews")
    op.alter_column("audit_log", "report_id", nullable=False)
    op.drop_column("users", "can_second_review")

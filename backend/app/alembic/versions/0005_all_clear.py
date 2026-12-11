"""Add all_clears table for observer-verified All-Clear messages

Revision ID: 0005_all_clear
Revises: 0004_demo_mode
Create Date: 2026-12-11 15:05:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0005_all_clear"
down_revision: str | None = "0004_demo_mode"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "all_clears",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("report_id", sa.Uuid(), nullable=False),
        sa.Column("sent_by_observer_id", sa.Uuid(), nullable=False),
        sa.Column("pidgin_text", sa.Text(), nullable=False),
        sa.Column("hausa_text", sa.Text(), nullable=False),
        sa.Column("yoruba_text", sa.Text(), nullable=False),
        sa.Column("igbo_text", sa.Text(), nullable=False),
        sa.Column("english_text", sa.Text(), nullable=False),
        sa.Column("audit_hash", sa.String(length=128), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["report_id"], ["reports.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["sent_by_observer_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("report_id"),
    )
    op.create_index("ix_all_clears_report_id", "all_clears", ["report_id"], unique=True)
    op.create_index(
        "ix_all_clears_sent_by_observer_id",
        "all_clears",
        ["sent_by_observer_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_all_clears_sent_by_observer_id", table_name="all_clears")
    op.drop_index("ix_all_clears_report_id", table_name="all_clears")
    op.drop_table("all_clears")

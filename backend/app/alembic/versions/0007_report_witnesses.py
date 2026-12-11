"""Add report_witnesses table for 'I saw it too' witness counts

Revision ID: 0007_report_witnesses
Revises: 0006_observer_checkins
Create Date: 2026-12-11 16:40:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0007_report_witnesses"
down_revision: str | None = "0006_observer_checkins"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "report_witnesses",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("report_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column(
            "is_demo",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["report_id"], ["reports.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("report_id", "user_id", name="uq_witness_report_user"),
    )
    op.create_index(
        "ix_report_witnesses_report_id",
        "report_witnesses",
        ["report_id"],
        unique=False,
    )
    op.create_index(
        "ix_report_witnesses_user_id",
        "report_witnesses",
        ["user_id"],
        unique=False,
    )
    op.create_index(
        "ix_report_witnesses_is_demo",
        "report_witnesses",
        ["is_demo"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_report_witnesses_is_demo", table_name="report_witnesses")
    op.drop_index("ix_report_witnesses_user_id", table_name="report_witnesses")
    op.drop_index("ix_report_witnesses_report_id", table_name="report_witnesses")
    op.drop_table("report_witnesses")

"""Add all_good_taps table for 'All good here' and queue length

Revision ID: 0008_all_good_taps
Revises: 0007_report_witnesses
Create Date: 2026-12-13 09:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0008_all_good_taps"
down_revision: str | None = "0007_report_witnesses"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_INDEXED = ("user_id", "polling_unit_code", "is_demo", "created_at")


def upgrade() -> None:
    op.create_table(
        "all_good_taps",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("polling_unit_code", sa.String(length=64), nullable=False),
        sa.Column("queue", sa.String(length=16), nullable=False),
        sa.Column(
            "is_demo",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    for column in _INDEXED:
        op.create_index(f"ix_all_good_taps_{column}", "all_good_taps", [column])


def downgrade() -> None:
    for column in reversed(_INDEXED):
        op.drop_index(f"ix_all_good_taps_{column}", table_name="all_good_taps")
    op.drop_table("all_good_taps")

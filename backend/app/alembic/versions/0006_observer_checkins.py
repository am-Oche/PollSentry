"""Add observer_checkins table for accredited observer check-in/out

Revision ID: 0006_observer_checkins
Revises: 0005_all_clear
Create Date: 2026-12-11 16:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0006_observer_checkins"
down_revision: str | None = "0005_all_clear"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "observer_checkins",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("observer_id", sa.Uuid(), nullable=False),
        sa.Column("polling_unit_code", sa.String(length=64), nullable=False),
        sa.Column("polling_unit_name", sa.String(length=255), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=True),
        sa.Column("longitude", sa.Float(), nullable=True),
        sa.Column("checked_in_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("checked_out_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "is_demo",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column("demo_cleared_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["observer_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_observer_checkins_observer_id",
        "observer_checkins",
        ["observer_id"],
        unique=False,
    )
    op.create_index(
        "ix_observer_checkins_polling_unit_code",
        "observer_checkins",
        ["polling_unit_code"],
        unique=False,
    )
    op.create_index(
        "ix_observer_checkins_checked_out_at",
        "observer_checkins",
        ["checked_out_at"],
        unique=False,
    )
    op.create_index(
        "ix_observer_checkins_is_demo",
        "observer_checkins",
        ["is_demo"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_observer_checkins_is_demo", table_name="observer_checkins")
    op.drop_index("ix_observer_checkins_checked_out_at", table_name="observer_checkins")
    op.drop_index("ix_observer_checkins_polling_unit_code", table_name="observer_checkins")
    op.drop_index("ix_observer_checkins_observer_id", table_name="observer_checkins")
    op.drop_table("observer_checkins")

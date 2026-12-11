"""Add is_demo and demo_cleared_at columns to reports for isolated Demo Mode

Revision ID: 0004_demo_mode
Revises: 0003_face_blur_gps_strip
Create Date: 2026-12-11 13:30:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0004_demo_mode"
down_revision: str | None = "0003_face_blur_gps_strip"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "reports",
        sa.Column(
            "is_demo",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )
    op.add_column(
        "reports",
        sa.Column("demo_cleared_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_reports_is_demo", "reports", ["is_demo"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_reports_is_demo", table_name="reports")
    op.drop_column("reports", "demo_cleared_at")
    op.drop_column("reports", "is_demo")

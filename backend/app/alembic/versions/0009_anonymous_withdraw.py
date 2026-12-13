"""Add anonymous flag and withdraw code hash to reports

Revision ID: 0009_anonymous_withdraw
Revises: 0008_all_good_taps
Create Date: 2026-12-13 14:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0009_anonymous_withdraw"
down_revision: str | None = "0008_all_good_taps"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "reports",
        sa.Column(
            "is_anonymous",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )
    op.add_column(
        "reports",
        sa.Column("withdraw_code_hash", sa.String(length=64), nullable=True),
    )
    op.create_index(
        "ix_reports_withdraw_code_hash", "reports", ["withdraw_code_hash"]
    )


def downgrade() -> None:
    op.drop_index("ix_reports_withdraw_code_hash", table_name="reports")
    op.drop_column("reports", "withdraw_code_hash")
    op.drop_column("reports", "is_anonymous")

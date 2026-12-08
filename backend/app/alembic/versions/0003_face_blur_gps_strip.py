"""Add Step 15 photo blur, EXIF strip, size tracking, and suspect unblur fields to reports

Revision ID: 0003_face_blur_gps_strip
Revises: 0002_second_review
Create Date: 2026-12-07 19:50:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0003_face_blur_gps_strip"
down_revision: str | None = "0002_second_review"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("reports", sa.Column("photo_blurred_url", sa.Text(), nullable=True))
    op.add_column(
        "reports",
        sa.Column(
            "faces_blurred_count",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("0"),
        ),
    )
    op.add_column(
        "reports",
        sa.Column(
            "photo_exif_stripped",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )
    op.add_column(
        "reports", sa.Column("photo_size_kb_before", sa.Integer(), nullable=True)
    )
    op.add_column(
        "reports", sa.Column("photo_size_kb_after", sa.Integer(), nullable=True)
    )
    op.add_column(
        "reports", sa.Column("unblurred_face_index", sa.Integer(), nullable=True)
    )
    op.add_column("reports", sa.Column("unblur_reason", sa.Text(), nullable=True))
    op.add_column(
        "reports", sa.Column("unblurred_by_observer_id", sa.Uuid(), nullable=True)
    )
    op.add_column(
        "reports", sa.Column("unblurred_at", sa.DateTime(timezone=True), nullable=True)
    )
    op.create_foreign_key(
        "fk_reports_unblurred_by_observer_id_users",
        "reports",
        "users",
        ["unblurred_by_observer_id"],
        ["id"],
    )
    op.create_index(
        "ix_reports_unblurred_by_observer_id",
        "reports",
        ["unblurred_by_observer_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_reports_unblurred_by_observer_id", table_name="reports")
    op.drop_constraint(
        "fk_reports_unblurred_by_observer_id_users", "reports", type_="foreignkey"
    )
    op.drop_column("reports", "unblurred_at")
    op.drop_column("reports", "unblurred_by_observer_id")
    op.drop_column("reports", "unblur_reason")
    op.drop_column("reports", "unblurred_face_index")
    op.drop_column("reports", "photo_size_kb_after")
    op.drop_column("reports", "photo_size_kb_before")
    op.drop_column("reports", "photo_exif_stripped")
    op.drop_column("reports", "faces_blurred_count")
    op.drop_column("reports", "photo_blurred_url")

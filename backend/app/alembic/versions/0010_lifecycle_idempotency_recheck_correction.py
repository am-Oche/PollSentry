"""Add duplicate match link, ageing/recheck/correction fields, and idempotency/recheck/correction tables

Revision ID: 0010_lifecycle_idemp
Revises: 0009_anonymous_withdraw
Create Date: 2026-12-29 14:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0010_lifecycle_idemp"
down_revision: str | None = "0009_anonymous_withdraw"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("reports", sa.Column("matched_report_id", sa.Uuid(), nullable=True))
    op.add_column(
        "reports",
        sa.Column(
            "recheck_status",
            sa.String(length=32),
            nullable=False,
            server_default=sa.text("'none'"),
        ),
    )
    op.add_column(
        "reports",
        sa.Column(
            "recheck_count",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("0"),
        ),
    )
    op.add_column(
        "reports",
        sa.Column("last_rechecked_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "reports",
        sa.Column(
            "correction_status",
            sa.String(length=32),
            nullable=False,
            server_default=sa.text("'none'"),
        ),
    )
    op.add_column(
        "reports",
        sa.Column(
            "correction_count",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("0"),
        ),
    )
    op.add_column(
        "reports",
        sa.Column("last_corrected_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column("reports", sa.Column("last_correction_reason", sa.Text(), nullable=True))
    op.create_foreign_key(
        "fk_reports_matched_report_id",
        "reports",
        "reports",
        ["matched_report_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index("ix_reports_matched_report_id", "reports", ["matched_report_id"])

    op.create_table(
        "idempotency_keys",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("scope", sa.String(length=128), nullable=False),
        sa.Column("actor_id", sa.Uuid(), nullable=False),
        sa.Column("idempotency_key", sa.String(length=128), nullable=False),
        sa.Column("request_hash", sa.String(length=64), nullable=False),
        sa.Column("response_status", sa.Integer(), nullable=False),
        sa.Column("response_body", sa.JSON(), nullable=False),
        sa.Column("resource_id", sa.Uuid(), nullable=True),
        sa.Column(
            "is_demo",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["actor_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "scope",
            "actor_id",
            "idempotency_key",
            name="uq_idempotency_scope_actor_key",
        ),
    )
    op.create_index("ix_idempotency_keys_scope", "idempotency_keys", ["scope"])
    op.create_index("ix_idempotency_keys_actor_id", "idempotency_keys", ["actor_id"])
    op.create_index(
        "ix_idempotency_keys_idempotency_key", "idempotency_keys", ["idempotency_key"]
    )
    op.create_index(
        "ix_idempotency_keys_resource_id", "idempotency_keys", ["resource_id"]
    )
    op.create_index("ix_idempotency_keys_is_demo", "idempotency_keys", ["is_demo"])
    op.create_index("ix_idempotency_keys_created_at", "idempotency_keys", ["created_at"])

    op.create_table(
        "report_rechecks",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("report_id", sa.Uuid(), nullable=False),
        sa.Column("observer_id", sa.Uuid(), nullable=False),
        sa.Column("outcome", sa.String(length=32), nullable=False),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column(
            "is_demo",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["observer_id"], ["users.id"]),
        sa.ForeignKeyConstraint(["report_id"], ["reports.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_report_rechecks_report_id", "report_rechecks", ["report_id"])
    op.create_index("ix_report_rechecks_observer_id", "report_rechecks", ["observer_id"])
    op.create_index("ix_report_rechecks_is_demo", "report_rechecks", ["is_demo"])
    op.create_index("ix_report_rechecks_created_at", "report_rechecks", ["created_at"])

    op.create_table(
        "report_corrections",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("report_id", sa.Uuid(), nullable=False),
        sa.Column("corrected_by_id", sa.Uuid(), nullable=False),
        sa.Column("previous_category", sa.String(length=64), nullable=False),
        sa.Column("new_category", sa.String(length=64), nullable=False),
        sa.Column("previous_severity", sa.String(length=32), nullable=False),
        sa.Column("new_severity", sa.String(length=32), nullable=False),
        sa.Column("previous_polling_unit_code", sa.String(length=64), nullable=False),
        sa.Column("new_polling_unit_code", sa.String(length=64), nullable=False),
        sa.Column("previous_what_happened", sa.Text(), nullable=True),
        sa.Column("new_what_happened", sa.Text(), nullable=True),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("audit_hash", sa.String(length=128), nullable=False),
        sa.Column(
            "is_demo",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["corrected_by_id"], ["users.id"]),
        sa.ForeignKeyConstraint(["report_id"], ["reports.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_report_corrections_report_id", "report_corrections", ["report_id"]
    )
    op.create_index(
        "ix_report_corrections_corrected_by_id",
        "report_corrections",
        ["corrected_by_id"],
    )
    op.create_index("ix_report_corrections_is_demo", "report_corrections", ["is_demo"])
    op.create_index(
        "ix_report_corrections_created_at", "report_corrections", ["created_at"]
    )


def downgrade() -> None:
    op.drop_index("ix_report_corrections_created_at", table_name="report_corrections")
    op.drop_index("ix_report_corrections_is_demo", table_name="report_corrections")
    op.drop_index(
        "ix_report_corrections_corrected_by_id", table_name="report_corrections"
    )
    op.drop_index("ix_report_corrections_report_id", table_name="report_corrections")
    op.drop_table("report_corrections")

    op.drop_index("ix_report_rechecks_created_at", table_name="report_rechecks")
    op.drop_index("ix_report_rechecks_is_demo", table_name="report_rechecks")
    op.drop_index("ix_report_rechecks_observer_id", table_name="report_rechecks")
    op.drop_index("ix_report_rechecks_report_id", table_name="report_rechecks")
    op.drop_table("report_rechecks")

    op.drop_index("ix_idempotency_keys_created_at", table_name="idempotency_keys")
    op.drop_index("ix_idempotency_keys_is_demo", table_name="idempotency_keys")
    op.drop_index("ix_idempotency_keys_resource_id", table_name="idempotency_keys")
    op.drop_index("ix_idempotency_keys_idempotency_key", table_name="idempotency_keys")
    op.drop_index("ix_idempotency_keys_actor_id", table_name="idempotency_keys")
    op.drop_index("ix_idempotency_keys_scope", table_name="idempotency_keys")
    op.drop_table("idempotency_keys")

    op.drop_index("ix_reports_matched_report_id", table_name="reports")
    op.drop_constraint("fk_reports_matched_report_id", "reports", type_="foreignkey")
    op.drop_column("reports", "last_correction_reason")
    op.drop_column("reports", "last_corrected_at")
    op.drop_column("reports", "correction_count")
    op.drop_column("reports", "correction_status")
    op.drop_column("reports", "last_rechecked_at")
    op.drop_column("reports", "recheck_count")
    op.drop_column("reports", "recheck_status")
    op.drop_column("reports", "matched_report_id")

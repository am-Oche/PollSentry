import re
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect
from sqlmodel import Session, SQLModel, select

from app.db.seed import seed_database
from app.models import (  # noqa: F401
    Alert,
    AllClear,
    AllGoodTap,
    AuditLog,
    Confirmation,
    IdempotencyRecord,
    Notice,
    NoticeCheck,
    ObserverCheckIn,
    PollingUnit,
    RejectionReview,
    Report,
    ReportCorrection,
    ReportMedia,
    ReportRecheck,
    ReportWitness,
    UserAccount,
)

EXPECTED_TABLES = {
    "users",
    "reports",
    "report_witnesses",
    "confirmations",
    "notices",
    "notice_checks",
    "observer_checkins",
    "alerts",
    "all_clears",
    "all_good_taps",
    "audit_log",
    "polling_units",
    "report_media",
    "rejection_reviews",
    "idempotency_keys",
    "report_rechecks",
    "report_corrections",
}


def test_nine_tables_and_fk_indexes_defined() -> None:
    assert set(SQLModel.metadata.tables.keys()) == EXPECTED_TABLES

    for table_name, table in SQLModel.metadata.tables.items():
        indexed_cols = {col.name for idx in table.indexes for col in idx.columns}
        for fk in table.foreign_keys:
            assert fk.column.table.name in EXPECTED_TABLES
            assert (
                fk.parent.name in indexed_cols
            ), f"FK column {table_name}.{fk.parent.name} must be indexed"


def test_create_tables_and_idempotent_seed() -> None:
    engine = create_engine("sqlite:///:memory:")
    SQLModel.metadata.create_all(engine)

    inspector = inspect(engine)
    assert set(inspector.get_table_names()) == EXPECTED_TABLES

    with Session(engine) as session:
        first = seed_database(session)
        assert first == {"polling_units": 10, "notices": 6}

        # Re-running seed must be idempotent
        second = seed_database(session)
        assert second == {"polling_units": 0, "notices": 0}

        pus = session.exec(select(PollingUnit)).all()
        notices = session.exec(select(Notice)).all()
        assert len(pus) == 10
        assert all(pu.state == "FCT" for pu in pus)
        assert len(notices) == 6
        assert all(
            n.source_url.startswith(
                (
                    "https://www.inecnigeria.org/",
                    "https://cvr.inecnigeria.org/",
                    "https://inecelectionresults.ng/",
                )
            )
            for n in notices
        )
        assert all(n.title.startswith("[Demo Sample]") for n in notices)


def test_supabase_sql_migration_complete() -> None:
    migrations_dir = Path(__file__).resolve().parents[1] / "supabase" / "migrations"
    sql = "\n".join(
        [
            (migrations_dir / "0001_init_pollsentry.sql").read_text(encoding="utf-8"),
            (migrations_dir / "0003_steps14_15.sql").read_text(encoding="utf-8"),
            (migrations_dir / "0004_demo_mode.sql").read_text(encoding="utf-8"),
            (migrations_dir / "0005_all_clear.sql").read_text(encoding="utf-8"),
            (migrations_dir / "0006_observer_checkins.sql").read_text(encoding="utf-8"),
            (migrations_dir / "0007_report_witnesses.sql").read_text(encoding="utf-8"),
            (migrations_dir / "0010_all_good_taps.sql").read_text(encoding="utf-8"),
            (
                migrations_dir
                / "0013_lifecycle_idempotency_recheck_correction.sql"
            ).read_text(encoding="utf-8"),
        ]
    )
    for tbl in EXPECTED_TABLES:
        assert f"create table if not exists public.{tbl}" in sql
        assert f"alter table public.{tbl} enable row level security;" in sql
    assert "add column if not exists is_demo" in sql
    assert "trg_prevent_self_confirmation" in sql
    assert "trg_audit_log_no_update" in sql
    assert "FCT/AMAC/01/001" in sql
    assert "https://www.inecnigeria.org/voters/education" in sql


def test_demo_users_not_blocked_by_auth_users_fk() -> None:
    migrations_dir = Path(__file__).resolve().parents[1] / "supabase" / "migrations"
    sql = (migrations_dir / "0008_demo_users_fk.sql").read_text(encoding="utf-8")
    assert "alter table public.users drop constraint if exists users_id_fkey;" in sql


def test_direct_supabase_access_to_report_data_is_removed() -> None:
    """After all migrations, no policy on report tables or storage may remain."""
    migrations_dir = Path(__file__).resolve().parents[1] / "supabase" / "migrations"
    live: set[tuple[str, str]] = set()
    for path in sorted(migrations_dir.glob("*.sql")):
        sql = re.sub(r"--[^\n]*", "", path.read_text(encoding="utf-8"))
        for verb, name, table in re.findall(
            r'(create policy|drop policy if exists)\s+("[^"]+"|\w+)\s+on\s+([\w.]+)', sql
        ):
            if verb == "create policy":
                live.add((name, table))
            else:
                assert (name, table) in live, f"0009 names an unknown policy: {name}"
                live.remove((name, table))
    # Only non-report data stays readable: public reference lists and your own profile
    assert {table for _, table in live} == {
        "public.polling_units",
        "public.notices",
        "public.users",
    }

    lock_sql = (migrations_dir / "0009_lock_direct_access.sql").read_text(encoding="utf-8")
    revoked = lock_sql.split("revoke all on table", 1)[1].split(";", 1)[0]
    assert "from anon, authenticated" in revoked
    protected = EXPECTED_TABLES - {"polling_units", "notices", "users"}
    later_sql = (migrations_dir / "0010_all_good_taps.sql").read_text(encoding="utf-8")
    assert "revoke all on table public.all_good_taps from anon, authenticated;" in later_sql
    step13_sql = (
        migrations_dir / "0013_lifecycle_idempotency_recheck_correction.sql"
    ).read_text(encoding="utf-8")
    for tbl in ("idempotency_keys", "report_rechecks", "report_corrections"):
        assert f"revoke all on table public.{tbl} from anon, authenticated;" in step13_sql
    assert (
        set(re.findall(r"public\.(\w+)", revoked))
        | {"all_good_taps", "idempotency_keys", "report_rechecks", "report_corrections"}
        == protected
    )


def test_alembic_offline_sql_generation(capsys: object) -> None:
    backend_dir = Path(__file__).resolve().parents[1]
    cfg = Config(str(backend_dir / "alembic.ini"))
    cfg.set_main_option("script_location", str(backend_dir / "app" / "alembic"))
    command.upgrade(cfg, "head", sql=True)
    captured = capsys.readouterr()  # type: ignore[attr-defined]
    for tbl in EXPECTED_TABLES:
        assert f"CREATE TABLE {tbl}" in captured.out

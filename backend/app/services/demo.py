from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

from sqlmodel import Session, col, select

from app.db.seed import SEED_NOTICES, seed_database
from app.models.tables import (
    Alert,
    AllGoodTap,
    Confirmation,
    IdempotencyRecord,
    NoticeCheck,
    ObserverCheckIn,
    Report,
    ReportCorrection,
    ReportRecheck,
    ReportWitness,
)
from app.schemas.auth import UserOut
from app.services.alerts import build_alert_translations
from app.services.audit import append_audit_entry
from app.services.users import ensure_user_row

DEMO_VOTER_ID = UUID("22222222-0000-4000-8000-000000000001")
DEMO_OBSERVER_ID = UUID("22222222-0000-4000-8000-000000000002")

DEMO_VOTER_USER = UserOut(
    id=str(DEMO_VOTER_ID),
    email="demo-voter@pollsentry.ng",
    role="voter",
    polling_unit_code="FCT/AMAC/01/001",
    can_second_review=False,
    created_at=datetime(2026, 12, 3, 7, 30, tzinfo=timezone.utc),
)

DEMO_OBSERVER_USER = UserOut(
    id=str(DEMO_OBSERVER_ID),
    email="demo-observer@pollsentry.ng",
    role="observer",
    polling_unit_code="FCT/AMAC/02/004",
    can_second_review=False,
    created_at=datetime(2026, 12, 3, 7, 35, tzinfo=timezone.utc),
)


def ensure_demo_users(session: Session) -> None:
    """Ensure the seeded demo voter and demo observer accounts exist in users."""
    ensure_user_row(session, DEMO_VOTER_USER)
    ensure_user_row(session, DEMO_OBSERVER_USER)


def reset_demo_data(session: Session) -> dict[str, int]:
    """Soft-clear active demo reports and restore a clean seeded demo dataset."""
    seed_database(session)
    ensure_demo_users(session)

    now = datetime.now(timezone.utc)
    active_demo = session.exec(
        select(Report).where(
            col(Report.is_demo).is_(True),
            col(Report.demo_cleared_at).is_(None),
        )
    ).all()
    for rep in active_demo:
        rep.demo_cleared_at = now
        session.add(rep)

    active_demo_checkins = session.exec(
        select(ObserverCheckIn).where(
            col(ObserverCheckIn.is_demo).is_(True),
            col(ObserverCheckIn.demo_cleared_at).is_(None),
        )
    ).all()
    for ci in active_demo_checkins:
        if ci.checked_out_at is None:
            ci.checked_out_at = now
        ci.demo_cleared_at = now
        session.add(ci)

    active_demo_witnesses = session.exec(
        select(ReportWitness).where(col(ReportWitness.is_demo).is_(True))
    ).all()
    for w in active_demo_witnesses:
        session.delete(w)
    for tap in session.exec(
        select(AllGoodTap).where(col(AllGoodTap.is_demo).is_(True))
    ).all():
        session.delete(tap)
    for row in session.exec(
        select(IdempotencyRecord).where(col(IdempotencyRecord.is_demo).is_(True))
    ).all():
        session.delete(row)
    for row in session.exec(
        select(ReportRecheck).where(col(ReportRecheck.is_demo).is_(True))
    ).all():
        session.delete(row)
    for row in session.exec(
        select(ReportCorrection).where(col(ReportCorrection.is_demo).is_(True))
    ).all():
        session.delete(row)
    session.flush()

    r1_id = uuid4()
    r2_id = uuid4()
    r3_id = uuid4()
    r4_id = uuid4()

    demo_reports = [
        Report(
            id=r1_id,
            reporter_id=DEMO_VOTER_ID,
            polling_unit_name="Wuse II Primary School",
            polling_unit_code="FCT/AMAC/01/001",
            lga="AMAC",
            state="FCT",
            latitude=9.0765,
            longitude=7.4754,
            what_happened=(
                "Presiding officer has not arrived with BVAS and ballot boxes as of 9:15 AM."
            ),
            category="late_start",
            severity="medium",
            status="reported",
            is_demo=True,
            created_at=now - timedelta(minutes=35),
        ),
        Report(
            id=r2_id,
            reporter_id=DEMO_VOTER_ID,
            polling_unit_name="Garki Model Primary School",
            polling_unit_code="FCT/AMAC/02/004",
            lga="AMAC",
            state="FCT",
            latitude=9.0333,
            longitude=7.4889,
            what_happened=(
                "Two people near the school gate are sharing cash to voters in the queue."
            ),
            category="vote_buying",
            severity="high",
            status="confirmed",
            is_demo=True,
            created_at=now - timedelta(minutes=25),
        ),
        Report(
            id=r3_id,
            reporter_id=DEMO_VOTER_ID,
            polling_unit_name="Maitama GSS Gate",
            polling_unit_code="FCT/AMAC/03/012",
            lga="AMAC",
            state="FCT",
            latitude=9.0928,
            longitude=7.4981,
            what_happened=(
                "Printed flyer pasted on the gate claims voting will close at 12 noon instead of 2:30 PM."
            ),
            category="fake_inec_notice",
            severity="high",
            status="alerted",
            is_demo=True,
            created_at=now - timedelta(minutes=15),
        ),
        Report(
            id=r4_id,
            reporter_id=DEMO_OBSERVER_ID,
            polling_unit_name="Kubwa Phase II Primary School",
            polling_unit_code="FCT/BWR/01/002",
            lga="Bwari",
            state="FCT",
            latitude=9.1538,
            longitude=7.3396,
            what_happened=(
                "Some ballot papers and ink pads have not reached this polling unit."
            ),
            category="missing_materials",
            severity="medium",
            status="reported",
            is_demo=True,
            created_at=now - timedelta(minutes=5),
        ),
    ]

    for rep in demo_reports:
        session.add(rep)
        session.flush()
        append_audit_entry(
            session,
            report_id=rep.id,
            actor_id=rep.reporter_id,
            action="REPORT_CREATED",
            data="demo-seed",
        )

    c2 = Confirmation(
        report_id=r2_id,
        confirmer_id=DEMO_OBSERVER_ID,
        note="Verified on site at Garki Model Primary School entrance.",
        created_at=now - timedelta(minutes=20),
    )
    c3 = Confirmation(
        report_id=r3_id,
        confirmer_id=DEMO_OBSERVER_ID,
        note="Confirmed flyer on gate contradicts official 2:30 PM closing time.",
        created_at=now - timedelta(minutes=12),
    )
    session.add(c2)
    session.add(c3)
    session.flush()

    append_audit_entry(
        session,
        report_id=r2_id,
        actor_id=DEMO_OBSERVER_ID,
        action="REPORT_CONFIRMED",
        data=str(c2.id),
    )
    append_audit_entry(
        session,
        report_id=r3_id,
        actor_id=DEMO_OBSERVER_ID,
        action="REPORT_CONFIRMED",
        data=str(c3.id),
    )

    voting_hours_notice_id = SEED_NOTICES[0]["id"]
    anti_vote_buying_notice_id = SEED_NOTICES[4]["id"]
    assert isinstance(voting_hours_notice_id, UUID)
    assert isinstance(anti_vote_buying_notice_id, UUID)

    session.add(
        NoticeCheck(
            report_id=r2_id,
            notice_id=anti_vote_buying_notice_id,
            result="matched",
            checked_at=now - timedelta(minutes=19),
        )
    )
    session.add(
        NoticeCheck(
            report_id=r3_id,
            notice_id=voting_hours_notice_id,
            result="matched",
            checked_at=now - timedelta(minutes=11),
        )
    )
    append_audit_entry(
        session,
        report_id=r2_id,
        actor_id=DEMO_OBSERVER_ID,
        action="NOTICE_CHECKED",
        data="matched",
    )
    append_audit_entry(
        session,
        report_id=r3_id,
        actor_id=DEMO_OBSERVER_ID,
        action="NOTICE_CHECKED",
        data="matched",
    )

    translations = build_alert_translations(
        "Maitama GSS Gate",
        "fake_inec_notice",
        "Voting closes 2:30 PM, anyone in queue before then go vote.",
    )
    demo_alert = Alert(
        report_id=r3_id,
        pidgin_text=translations.pcm,
        hausa_text=translations.ha,
        yoruba_text=translations.yo,
        igbo_text=translations.ig,
        english_text=translations.en,
        audio_urls={"pcm": None, "ha": None, "yo": None, "ig": None, "en": None},
        created_at=now - timedelta(minutes=10),
    )
    session.add(demo_alert)
    session.flush()

    append_audit_entry(
        session,
        report_id=r3_id,
        actor_id=DEMO_OBSERVER_ID,
        action="ALERT_SENT",
        data=str(demo_alert.id),
    )
    session.commit()

    return {"reports_seeded": len(demo_reports), "alerts_seeded": 1}


def ensure_demo_seeded(session: Session) -> None:
    """Seed initial demo data lazily if no active demo reports exist."""
    existing = session.exec(
        select(Report.id).where(
            col(Report.is_demo).is_(True),
            col(Report.demo_cleared_at).is_(None),
        )
    ).first()
    if existing is None:
        reset_demo_data(session)

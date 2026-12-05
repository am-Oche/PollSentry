from datetime import datetime, timezone
from uuid import UUID

from sqlmodel import Session, select

from app.models.tables import Notice, PollingUnit

SEED_POLLING_UNITS: list[dict[str, object]] = [
    {
        "id": UUID("11111111-0000-4000-8000-000000000001"),
        "name": "Wuse II Primary School",
        "code": "FCT/AMAC/01/001",
        "lga": "AMAC",
        "state": "FCT",
        "latitude": 9.0765,
        "longitude": 7.4754,
    },
    {
        "id": UUID("11111111-0000-4000-8000-000000000002"),
        "name": "Garki Model Primary School",
        "code": "FCT/AMAC/02/004",
        "lga": "AMAC",
        "state": "FCT",
        "latitude": 9.0333,
        "longitude": 7.4889,
    },
    {
        "id": UUID("11111111-0000-4000-8000-000000000003"),
        "name": "Maitama GSS Gate",
        "code": "FCT/AMAC/03/012",
        "lga": "AMAC",
        "state": "FCT",
        "latitude": 9.0928,
        "longitude": 7.4981,
    },
    {
        "id": UUID("11111111-0000-4000-8000-000000000004"),
        "name": "Gwarinpa Estate Primary School",
        "code": "FCT/AMAC/04/007",
        "lga": "AMAC",
        "state": "FCT",
        "latitude": 9.1095,
        "longitude": 7.4042,
    },
    {
        "id": UUID("11111111-0000-4000-8000-000000000005"),
        "name": "Nyanya Market Square",
        "code": "FCT/AMAC/05/003",
        "lga": "AMAC",
        "state": "FCT",
        "latitude": 9.0267,
        "longitude": 7.5683,
    },
    {
        "id": UUID("11111111-0000-4000-8000-000000000006"),
        "name": "Lugbe FHA Primary School",
        "code": "FCT/AMAC/06/009",
        "lga": "AMAC",
        "state": "FCT",
        "latitude": 8.9721,
        "longitude": 7.3672,
    },
    {
        "id": UUID("11111111-0000-4000-8000-000000000007"),
        "name": "Utako Motor Park Junction",
        "code": "FCT/AMAC/07/015",
        "lga": "AMAC",
        "state": "FCT",
        "latitude": 9.0672,
        "longitude": 7.4417,
    },
    {
        "id": UUID("11111111-0000-4000-8000-000000000008"),
        "name": "Kubwa Phase II Primary School",
        "code": "FCT/BWR/01/002",
        "lga": "Bwari",
        "state": "FCT",
        "latitude": 9.1538,
        "longitude": 7.3396,
    },
    {
        "id": UUID("11111111-0000-4000-8000-000000000009"),
        "name": "Bwari Town Hall",
        "code": "FCT/BWR/02/006",
        "lga": "Bwari",
        "state": "FCT",
        "latitude": 9.2845,
        "longitude": 7.3792,
    },
    {
        "id": UUID("11111111-0000-4000-8000-000000000010"),
        "name": "Gwagwalada Central Primary School",
        "code": "FCT/GWG/01/008",
        "lga": "Gwagwalada",
        "state": "FCT",
        "latitude": 8.9438,
        "longitude": 7.0785,
    },
]

SEED_NOTICES: list[dict[str, object]] = [
    {
        "id": UUID("99999999-0000-4000-8000-000000000001"),
        "title": "INEC Official Notice on Voting Hours (8:30 AM - 2:30 PM)",
        "body_text": (
            "Accreditation and voting run from 8:30 AM to 2:30 PM. "
            "All voters in the queue by 2:30 PM must be allowed to vote."
        ),
        "source_url": "https://inecnigeria.org/notices/voting-hours-2026",
        "issued_at": datetime(2026, 11, 25, 9, 0, tzinfo=timezone.utc),
    },
    {
        "id": UUID("99999999-0000-4000-8000-000000000002"),
        "title": "INEC Guidelines on BVAS Accreditation & PVC Requirement",
        "body_text": (
            "Only voters with a valid Permanent Voter Card (PVC) verified by BVAS "
            "may cast a ballot. No manual accreditation without commission approval."
        ),
        "source_url": "https://inecnigeria.org/notices/bvas-pvc-guidelines",
        "issued_at": datetime(2026, 11, 26, 10, 0, tzinfo=timezone.utc),
    },
    {
        "id": UUID("99999999-0000-4000-8000-000000000003"),
        "title": "INEC Notice on FCT Polling Unit Relocations",
        "body_text": (
            "Official polling unit relocations are published exclusively on "
            "inecnigeria.org 48 hours before election day. Flyers claiming "
            "unannounced shifts are unauthorized."
        ),
        "source_url": "https://inecnigeria.org/notices/fct-pu-relocations",
        "issued_at": datetime(2026, 11, 28, 12, 0, tzinfo=timezone.utc),
    },
    {
        "id": UUID("99999999-0000-4000-8000-000000000004"),
        "title": "INEC Directive on Form EC8A Display at Polling Units",
        "body_text": (
            "Presiding officers must sign, stamp, and paste a copy of Form EC8A "
            "in a visible spot at the polling unit immediately after counting."
        ),
        "source_url": "https://inecnigeria.org/notices/ec8a-display",
        "issued_at": datetime(2026, 11, 29, 14, 0, tzinfo=timezone.utc),
    },
    {
        "id": UUID("99999999-0000-4000-8000-000000000005"),
        "title": "INEC Advisory Against Cash Inducement Near Polling Booths",
        "body_text": (
            "Buying or selling votes and displaying party cash within 300 metres "
            "of a polling unit is an electoral offence."
        ),
        "source_url": "https://inecnigeria.org/notices/anti-vote-buying",
        "issued_at": datetime(2026, 11, 30, 8, 0, tzinfo=timezone.utc),
    },
    {
        "id": UUID("99999999-0000-4000-8000-000000000006"),
        "title": "INEC Priority Queue Guidelines for Persons with Disabilities & Elderly",
        "body_text": (
            "Elderly voters, pregnant women, nursing mothers, and persons with "
            "disabilities must be granted priority access at polling units."
        ),
        "source_url": "https://inecnigeria.org/notices/priority-access-2026",
        "issued_at": datetime(2026, 12, 1, 9, 30, tzinfo=timezone.utc),
    },
]


def seed_database(session: Session) -> dict[str, int]:
    """Idempotently seed demo polling units and official INEC notices."""
    inserted_pus = 0
    for pu in SEED_POLLING_UNITS:
        exists = session.exec(
            select(PollingUnit).where(PollingUnit.code == str(pu["code"]))
        ).first()
        if not exists:
            session.add(PollingUnit(**pu))
            inserted_pus += 1

    inserted_notices = 0
    for notice in SEED_NOTICES:
        exists = session.exec(
            select(Notice).where(Notice.id == notice["id"])
        ).first()
        if not exists:
            session.add(Notice(**notice))
            inserted_notices += 1

    session.commit()
    return {"polling_units": inserted_pus, "notices": inserted_notices}

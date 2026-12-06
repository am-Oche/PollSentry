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

# Demo-sample summaries linked strictly to verified HTTP-200 official INEC portals.
SEED_NOTICES: list[dict[str, object]] = [
    {
        "id": UUID("99999999-0000-4000-8000-000000000001"),
        "title": "[Demo Sample] INEC Voter Education: Voting Hours (8:30 AM - 2:30 PM)",
        "body_text": (
            "Demo sample based on INEC voter education: accreditation and voting "
            "run from 8:30 AM to 2:30 PM. All voters in the queue by 2:30 PM may vote."
        ),
        "source_url": "https://www.inecnigeria.org/voters/education",
        "issued_at": datetime(2026, 11, 25, 9, 0, tzinfo=timezone.utc),
    },
    {
        "id": UUID("99999999-0000-4000-8000-000000000002"),
        "title": "[Demo Sample] INEC PVC & BVAS Accreditation Guidelines",
        "body_text": (
            "Demo sample based on INEC PVC/BVAS policy: only voters with a valid "
            "Permanent Voter Card (PVC) verified by BVAS may cast a ballot. "
            "No manual accreditation without commission approval."
        ),
        "source_url": (
            "https://www.inecnigeria.org/press/"
            "devolution-of-permanent-voter-card-pvc-collection-to-registration-areas-wards-na"
        ),
        "issued_at": datetime(2026, 11, 26, 10, 0, tzinfo=timezone.utc),
    },
    {
        "id": UUID("99999999-0000-4000-8000-000000000003"),
        "title": "[Demo Sample] INEC Polling Unit Locator & Relocations",
        "body_text": (
            "Demo sample referencing INEC's polling unit locator: verify official "
            "polling unit locations and any approved shifts on cvr.inecnigeria.org/locator."
        ),
        "source_url": "https://cvr.inecnigeria.org/locator",
        "issued_at": datetime(2026, 11, 28, 12, 0, tzinfo=timezone.utc),
    },
    {
        "id": UUID("99999999-0000-4000-8000-000000000004"),
        "title": "[Demo Sample] INEC IReV Portal & Form EC8A Display",
        "body_text": (
            "Demo sample referencing INEC IReV: presiding officers sign, stamp, and "
            "paste Form EC8A at the polling unit and transmit results to IReV."
        ),
        "source_url": "https://inecelectionresults.ng/",
        "issued_at": datetime(2026, 11, 29, 14, 0, tzinfo=timezone.utc),
    },
    {
        "id": UUID("99999999-0000-4000-8000-000000000005"),
        "title": "[Demo Sample] INEC Election Calendar & Anti-Vote-Buying Conduct",
        "body_text": (
            "Demo sample referencing INEC election conduct rules: buying or selling "
            "votes and cash inducement near a polling unit is an electoral offence."
        ),
        "source_url": "https://www.inecnigeria.org/elections/calendar",
        "issued_at": datetime(2026, 11, 30, 8, 0, tzinfo=timezone.utc),
    },
    {
        "id": UUID("99999999-0000-4000-8000-000000000006"),
        "title": "[Demo Sample] INEC Off-Cycle 2026 & Priority Voter Access",
        "body_text": (
            "Demo sample referencing INEC off-cycle election access rules: elderly "
            "voters, pregnant women, nursing mothers, and persons with disabilities "
            "receive priority queue access."
        ),
        "source_url": "https://www.inecnigeria.org/elections/off-cycle-2026",
        "issued_at": datetime(2026, 12, 1, 9, 30, tzinfo=timezone.utc),
    },
]


def seed_database(session: Session) -> dict[str, int]:
    """Idempotently seed demo polling units and demo-sample INEC notice references."""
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

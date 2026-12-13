from collections.abc import Generator
from functools import lru_cache

from sqlalchemy import Engine
from sqlmodel import Session, create_engine

from app.core.config import settings
from app.db.seed import seed_database
from app.models import (  # noqa: F401
    Alert,
    AllClear,
    AllGoodTap,
    AuditLog,
    Confirmation,
    Notice,
    NoticeCheck,
    ObserverCheckIn,
    PollingUnit,
    RejectionReview,
    Report,
    ReportMedia,
    ReportWitness,
    UserAccount,
)


@lru_cache(maxsize=1)
def get_engine() -> Engine:
    return create_engine(str(settings.SQLALCHEMY_DATABASE_URI))


def get_db() -> Generator[Session, None, None]:
    with Session(get_engine()) as session:
        yield session


def init_db(session: Session) -> dict[str, int]:
    """Seed initial polling units and official INEC notices."""
    return seed_database(session)

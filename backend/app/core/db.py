from collections.abc import Generator

from sqlmodel import Session, create_engine

from app.core.config import settings
from app.db.seed import seed_database
from app.models import (  # noqa: F401
    Alert,
    AuditLog,
    Confirmation,
    Notice,
    NoticeCheck,
    PollingUnit,
    Report,
    ReportMedia,
    UserAccount,
)

engine = create_engine(str(settings.SQLALCHEMY_DATABASE_URI))


def get_db() -> Generator[Session, None, None]:
    with Session(engine) as session:
        yield session


def init_db(session: Session) -> dict[str, int]:
    """Seed initial polling units and official INEC notices."""
    return seed_database(session)

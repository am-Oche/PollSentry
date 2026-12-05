from uuid import UUID

from sqlmodel import Session

from app.models.tables import UserAccount
from app.schemas.auth import UserOut


def ensure_user_row(session: Session, user: UserOut) -> UUID:
    """Ensure a mirroring public.users row exists for the authenticated Supabase user."""
    uid = UUID(user.id)
    existing = session.get(UserAccount, uid)
    if not existing:
        session.add(
            UserAccount(
                id=uid,
                email=str(user.email),
                role=user.role,
                polling_unit_code=user.polling_unit_code,
                created_at=user.created_at,
            )
        )
        session.flush()
    return uid

from typing import Annotated

from fastapi import Depends
from sqlmodel import Session

from app.core.auth import (
    AdminUser,
    CurrentUser,
    ObserverUser,
    OptionalUser,
    ReporterUser,
)
from app.core.db import get_db

SessionDep = Annotated[Session, Depends(get_db)]

__all__ = [
    "AdminUser",
    "CurrentUser",
    "ObserverUser",
    "OptionalUser",
    "ReporterUser",
    "SessionDep",
]

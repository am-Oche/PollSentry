from collections.abc import Callable, Coroutine
from datetime import datetime, timezone
from typing import Annotated, Any, cast

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from supabase import AsyncClientOptions
from supabase._async.client import AsyncClient, create_client

from app.core.config import settings
from app.core.errors import ApiError
from app.schemas.auth import ObserverStatus, Role, UserOut

OBSERVER_STATUSES: tuple[ObserverStatus, ...] = ("pending", "approved", "declined")
VALID_ROLES: tuple[Role, ...] = ("voter", "observer", "admin")

bearer_scheme = HTTPBearer(auto_error=False)


async def get_supabase_client() -> AsyncClient:
    """Create an async Supabase client configured from environment settings."""
    client = await create_client(
        settings.SUPABASE_URL,
        settings.SUPABASE_KEY,
        options=AsyncClientOptions(
            postgrest_client_timeout=10,
            storage_client_timeout=10,
        ),
    )
    return client


SupabaseClientDep = Annotated[AsyncClient, Depends(get_supabase_client)]
CredentialsDep = Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)]


def extract_user_out(sb_user: Any) -> UserOut:
    """Build UserOut from a Supabase Auth user object.

    Authorization role is read ONLY from server-controlled app_metadata,
    never from user-editable user_metadata. The display name is the one thing read
    from user_metadata: it grants nothing and is only ever returned to its owner.
    """
    app_meta = getattr(sb_user, "app_metadata", None) or {}
    raw_role = app_meta.get("role", "voter")
    role: Role = cast(Role, raw_role) if raw_role in VALID_ROLES else "voter"
    # An observer counts only after a team admin approves. Accounts made before this
    # rule have no status, so they wait for approval like everyone else.
    raw_status = app_meta.get("observer_status")
    observer_status: ObserverStatus = "none"
    if raw_status in OBSERVER_STATUSES:
        observer_status = cast(ObserverStatus, raw_status)
    elif role == "observer":
        observer_status = "pending"
    if role == "observer" and observer_status != "approved":
        role = "voter"
    polling_unit_code = app_meta.get("polling_unit_code")
    full_name = (getattr(sb_user, "user_metadata", None) or {}).get("full_name")

    created_at = getattr(sb_user, "created_at", None)
    if created_at is None:
        created_at = datetime.now(timezone.utc)

    return UserOut(
        id=str(sb_user.id),
        email=str(sb_user.email),
        full_name=str(full_name) if full_name else None,
        role=role,
        polling_unit_code=polling_unit_code,
        observer_status=observer_status,
        created_at=created_at,
    )


async def get_current_user(
    credentials: CredentialsDep,
    supabase_client: SupabaseClientDep,
) -> UserOut:
    """Validate Bearer JWT via Supabase Auth and return the authenticated user."""
    if not credentials or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise ApiError(401, "UNAUTHORIZED", "Authentication required.")

    try:
        user_rsp = await supabase_client.auth.get_user(jwt=credentials.credentials)
    except Exception as exc:
        raise ApiError(401, "UNAUTHORIZED", "Invalid or expired token.") from exc

    sb_user = getattr(user_rsp, "user", None)
    if not sb_user:
        raise ApiError(401, "UNAUTHORIZED", "Invalid or expired token.")

    return extract_user_out(sb_user)


async def get_optional_user(
    credentials: CredentialsDep,
    supabase_client: SupabaseClientDep,
) -> UserOut | None:
    """Return authenticated user when Bearer JWT is valid, otherwise None."""
    if not credentials or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        return None
    try:
        user_rsp = await supabase_client.auth.get_user(jwt=credentials.credentials)
    except Exception:
        return None
    sb_user = getattr(user_rsp, "user", None)
    if not sb_user:
        return None
    return extract_user_out(sb_user)


CurrentUser = Annotated[UserOut, Depends(get_current_user)]
OptionalUser = Annotated[UserOut | None, Depends(get_optional_user)]


def require_roles(
    *allowed_roles: Role,
) -> Callable[[CurrentUser], Coroutine[Any, Any, UserOut]]:
    """Dependency factory enforcing that the authenticated user has one of allowed_roles."""

    async def _check_role(user: CurrentUser) -> UserOut:
        if user.role not in allowed_roles:
            raise ApiError(
                403,
                "ROLE_NOT_ALLOWED",
                f"Role '{user.role}' is not permitted for this action.",
            )
        return user

    return _check_role


ReporterUser = Annotated[UserOut, Depends(require_roles("voter", "observer", "admin"))]
ObserverUser = Annotated[UserOut, Depends(require_roles("observer"))]
AdminUser = Annotated[UserOut, Depends(require_roles("admin"))]

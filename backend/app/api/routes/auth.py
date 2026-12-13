import logging

from fastapi import APIRouter, Request

from app.core.auth import CurrentUser, SupabaseClientDep, extract_user_out
from app.core.errors import ApiError
from app.core.rate_limit import limiter
from app.schemas.auth import (
    AuthResponse,
    LoginRequest,
    SignupRequest,
    UpdateMeRequest,
    UserOut,
)
from app.services.people import DeviceId, device_hash, remember_device

logger = logging.getLogger("uvicorn")

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/signup", status_code=201, response_model=AuthResponse)
@limiter.limit("5/minute")
async def signup(
    request: Request,  # noqa: ARG001
    payload: SignupRequest,
    supabase_client: SupabaseClientDep,
    x_device_id: DeviceId = None,
) -> AuthResponse:
    """Open a voter account. Asking to be an observer only sends a request to the team."""
    if payload.role == "admin":
        raise ApiError(
            400,
            "ROLE_NOT_ALLOWED",
            "Admin accounts cannot be self-registered.",
        )

    app_metadata: dict[str, object] = {
        "role": "voter",
        "polling_unit_code": payload.polling_unit_code,
    }
    if payload.role == "observer":
        app_metadata["observer_status"] = "pending"
    if hashed := device_hash(x_device_id):
        app_metadata["devices"] = [hashed]

    try:
        create_rsp = await supabase_client.auth.admin.create_user(
            {
                "email": payload.email,
                "password": payload.password,
                "email_confirm": True,
                "app_metadata": app_metadata,
                "user_metadata": (
                    {"full_name": payload.full_name} if payload.full_name else {}
                ),
            }
        )
    except Exception as exc:
        msg = str(exc).lower()
        if "already" in msg or "exists" in msg or "duplicate" in msg:
            raise ApiError(
                409,
                "EMAIL_ALREADY_EXISTS",
                "An account with this email already exists.",
            ) from exc
        raise ApiError(400, "VALIDATION_ERROR", f"Signup failed: {exc}") from exc

    if not getattr(create_rsp, "user", None):
        raise ApiError(400, "VALIDATION_ERROR", "Could not create user account.")

    try:
        sign_in_rsp = await supabase_client.auth.sign_in_with_password(
            {"email": payload.email, "password": payload.password}
        )
    except Exception as exc:
        raise ApiError(401, "INVALID_CREDENTIALS", "Account created but login failed.") from exc

    session = getattr(sign_in_rsp, "session", None)
    user = getattr(sign_in_rsp, "user", None) or create_rsp.user
    if not session or not getattr(session, "access_token", None):
        raise ApiError(401, "INVALID_CREDENTIALS", "Could not issue access token.")

    return AuthResponse(
        access_token=session.access_token,
        token_type="bearer",
        user=extract_user_out(user),
    )


@router.post("/login", response_model=AuthResponse)
@limiter.limit("10/minute")
async def login(
    request: Request,  # noqa: ARG001
    payload: LoginRequest,
    supabase_client: SupabaseClientDep,
    x_device_id: DeviceId = None,
) -> AuthResponse:
    """Authenticate an existing user via Supabase Auth and return a JWT."""
    try:
        rsp = await supabase_client.auth.sign_in_with_password(
            {"email": payload.email, "password": payload.password}
        )
    except Exception as exc:
        raise ApiError(401, "INVALID_CREDENTIALS", "Invalid email or password.") from exc

    session = getattr(rsp, "session", None)
    user = getattr(rsp, "user", None)
    if not session or not getattr(session, "access_token", None) or not user:
        raise ApiError(401, "INVALID_CREDENTIALS", "Invalid email or password.")

    try:
        await remember_device(supabase_client, user, x_device_id)
    except Exception:
        # Never lock a person out because of this extra check
        logger.warning("Could not save the device hash at login", exc_info=True)

    return AuthResponse(
        access_token=session.access_token,
        token_type="bearer",
        user=extract_user_out(user),
    )


@router.get("/me", response_model=UserOut)
async def read_me(current_user: CurrentUser) -> UserOut:
    """Return the authenticated user extracted from the Bearer JWT."""
    return current_user


@router.patch("/me", response_model=UserOut)
@limiter.limit("10/minute")
async def update_me(
    request: Request,  # noqa: ARG001
    payload: UpdateMeRequest,
    current_user: CurrentUser,
    supabase_client: SupabaseClientDep,
) -> UserOut:
    """Change your own display name. Role, email and polling unit cannot change here."""
    try:
        rsp = await supabase_client.auth.admin.update_user_by_id(
            current_user.id, {"user_metadata": {"full_name": payload.full_name}}
        )
    except Exception as exc:
        raise ApiError(
            502, "PROFILE_UPDATE_FAILED", "Could not save your name. Try again."
        ) from exc
    return extract_user_out(rsp.user)


@router.post("/observer-request", response_model=UserOut)
@limiter.limit("5/minute")
async def request_observer_access(
    request: Request,  # noqa: ARG001
    current_user: CurrentUser,
    supabase_client: SupabaseClientDep,
) -> UserOut:
    """Ask the team to make your existing voter account an observer account."""
    if current_user.role != "voter" or current_user.observer_status != "none":
        raise ApiError(
            409,
            "OBSERVER_REQUEST_EXISTS",
            "You already asked, or your account cannot ask to be an observer.",
        )
    try:
        rsp = await supabase_client.auth.admin.update_user_by_id(
            current_user.id, {"app_metadata": {"observer_status": "pending"}}
        )
    except Exception as exc:
        raise ApiError(
            502, "OBSERVER_REQUEST_FAILED", "Could not send your request. Try again."
        ) from exc
    return extract_user_out(rsp.user)

import logging

from fastapi import APIRouter, Request
from sqlmodel import select

from app.api.deps import SessionDep
from app.core.auth import CurrentUser, SupabaseClientDep, extract_user_out
from app.core.errors import ApiError
from app.core.rate_limit import limiter
from app.models.tables import PollingUnit
from app.schemas.auth import (
    AuthResponse,
    EmailCodeSendRequest,
    EmailCodeSendResponse,
    EmailCodeVerifyRequest,
    LoginRequest,
    SignupRequest,
    UpdateMeRequest,
    UserOut,
)
from app.services.people import DeviceId, device_hash, remember_device
from app.services.users import ensure_user_row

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


@router.post("/email-code/send", response_model=EmailCodeSendResponse)
@limiter.limit("3/minute")
async def send_email_code(
    request: Request,  # noqa: ARG001
    payload: EmailCodeSendRequest,
    supabase_client: SupabaseClientDep,
) -> EmailCodeSendResponse:
    """Send (or resend) a 6-digit email OTP verification code via Supabase Auth."""
    try:
        await supabase_client.auth.sign_in_with_otp(
            {
                "email": str(payload.email),
                "options": {"should_create_user": True},
            }
        )
    except Exception as exc:
        msg = str(exc).lower()
        if "rate" in msg or "too many" in msg or "429" in msg or "seconds" in msg:
            raise ApiError(
                429,
                "RATE_LIMIT_EXCEEDED",
                "Too many code requests. Wait a minute before asking for a new code.",
            ) from exc
        raise ApiError(
            502,
            "OTP_SEND_FAILED",
            "Could not send verification code. Try again.",
        ) from exc

    return EmailCodeSendResponse(
        ok=True,
        email=payload.email,
        message="Verification code sent.",
    )


@router.post("/email-code/verify", response_model=AuthResponse)
@limiter.limit("5/minute")
async def verify_email_code(
    request: Request,  # noqa: ARG001
    payload: EmailCodeVerifyRequest,
    supabase_client: SupabaseClientDep,
    x_device_id: DeviceId = None,
) -> AuthResponse:
    """Verify a 6-digit email OTP code via Supabase Auth and return a session JWT."""
    try:
        rsp = await supabase_client.auth.verify_otp(
            {
                "email": str(payload.email),
                "token": payload.code,
                "type": "email",
            }
        )
    except Exception as exc:
        msg = str(exc).lower()
        if "expired" in msg:
            raise ApiError(
                400,
                "CODE_EXPIRED",
                "That code is too old. Ask for a new one.",
            ) from exc
        if any(
            token in msg
            for token in ("invalid", "otp", "token", "400", "401", "403")
        ):
            raise ApiError(
                400,
                "INVALID_CODE",
                "That code is wrong. Check it and try again.",
            ) from exc
        raise ApiError(
            502,
            "OTP_VERIFY_FAILED",
            "Could not verify email code. Try again.",
        ) from exc

    session = getattr(rsp, "session", None)
    user = getattr(rsp, "user", None)
    if not session or not getattr(session, "access_token", None) or not user:
        raise ApiError(
            400,
            "INVALID_CODE",
            "That code is wrong. Check it and try again.",
        )

    try:
        await remember_device(supabase_client, user, x_device_id)
    except Exception:
        logger.warning("Could not save the device hash at OTP login", exc_info=True)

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
    session: SessionDep,
) -> UserOut:
    """Change your own display name or saved polling unit. Role and email cannot change here."""
    attributes: dict[str, object] = {}
    if payload.full_name is not None:
        attributes["user_metadata"] = {"full_name": payload.full_name}

    unit_updated = "polling_unit_code" in payload.model_fields_set
    if unit_updated:
        if payload.polling_unit_code is not None:
            unit = session.exec(
                select(PollingUnit).where(PollingUnit.code == payload.polling_unit_code)
            ).first()
            if not unit:
                raise ApiError(404, "POLLING_UNIT_NOT_FOUND", "Polling unit not found.")
        attributes["app_metadata"] = {"polling_unit_code": payload.polling_unit_code}

    try:
        rsp = await supabase_client.auth.admin.update_user_by_id(
            current_user.id, attributes
        )
    except Exception as exc:
        raise ApiError(
            502, "PROFILE_UPDATE_FAILED", "Could not save your profile changes. Try again."
        ) from exc

    updated_user = extract_user_out(rsp.user)
    if unit_updated:
        ensure_user_row(session, updated_user)
        session.commit()
    return updated_user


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

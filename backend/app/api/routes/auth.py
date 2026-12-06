from fastapi import APIRouter, Request

from app.core.auth import CurrentUser, SupabaseClientDep, extract_user_out
from app.core.errors import ApiError
from app.core.rate_limit import limiter
from app.schemas.auth import AuthResponse, LoginRequest, SignupRequest, UserOut

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/signup", status_code=201, response_model=AuthResponse)
@limiter.limit("5/minute")
async def signup(
    request: Request,  # noqa: ARG001
    payload: SignupRequest,
    supabase_client: SupabaseClientDep,
) -> AuthResponse:
    """Register a voter or observer via Supabase Auth and return a JWT."""
    if payload.role == "admin":
        raise ApiError(
            400,
            "ROLE_NOT_ALLOWED",
            "Admin accounts cannot be self-registered.",
        )

    try:
        create_rsp = await supabase_client.auth.admin.create_user(
            {
                "email": payload.email,
                "password": payload.password,
                "email_confirm": True,
                "app_metadata": {
                    "role": payload.role,
                    "polling_unit_code": payload.polling_unit_code,
                },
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

    return AuthResponse(
        access_token=session.access_token,
        token_type="bearer",
        user=extract_user_out(user),
    )


@router.get("/me", response_model=UserOut)
async def read_me(current_user: CurrentUser) -> UserOut:
    """Return the authenticated user extracted from the Bearer JWT."""
    return current_user

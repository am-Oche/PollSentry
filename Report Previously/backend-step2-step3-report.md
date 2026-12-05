# PollSentry Backend — Detailed Report (Backend Step 2 through Step 3)

**Workspace:** `c:\Users\daven\PollSentry`  
**Scope:** Backend only (`backend/`, `.env.example`, `.gitignore`, `openapi.yaml`). No frontend screens (`src/routes/`, `src/components/ui/`) were modified.  
**Period Covered:** From `Start Backend Step 2 only` through completion of Backend Step 3 (Auth).

---

## 1. Backend Step 2 — Scaffold Backend from FastAPI + Supabase Template

### 1.1 Environment & Tooling Checks
- Checked local tooling availability:
  - `uv`: not installed
  - `docker`: not installed
  - `supabase` CLI: not installed
  - `python`: Python `3.14.7`
  - `pip`: `26.2.1`
- Checked for `.env` / `backend/.env`: neither existed (`False`).

### 1.2 Template Clone & Scaffolding into `backend/`
- Cloned `https://github.com/AtticusZeller/fastapi_supabase_template.git` (`--depth 1`, MIT license) into a temporary directory `_tmp_atticus`.
- Copied `_tmp_atticus/backend` into `c:\Users\daven\PollSentry\backend` and removed `_tmp_atticus`.
- Did **not** commit `_tmp_atticus/.env`; instead created root `.env.example` documenting:
  - `DOMAIN`, `ENVIRONMENT`, `PROJECT_NAME`, `BACKEND_CORS_ORIGINS`, `SECRET_KEY`
  - `SUPABASE_URL`, `SUPABASE_KEY`
  - `POSTGRES_SERVER`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`
  - `FIRST_SUPERUSER`, `FIRST_SUPERUSER_PASSWORD`
- Appended Python ignores (`.venv/`, `__pycache__/`, `*.pyc`, `.pytest_cache/`) to `.gitignore`.

### 1.3 Python Virtual Environment & Dependencies
- Created `backend/.venv` using `python -m venv backend\.venv`.
- Installed editable package `./backend` plus test/YAML tools via `backend\.venv\Scripts\python.exe -m pip install -e ./backend pytest httpx faker pyyaml`, installing:
  - `fastapi==0.165.1`, `uvicorn==0.55.0`, `pydantic==2.14.4`, `pydantic-settings==2.16.4`
  - `supabase==2.34.1`, `supabase-auth==2.34.1`, `postgrest==2.34.1`, `storage3==2.34.1`, `realtime==2.34.1`
  - `sqlmodel==0.0.50`, `SQLAlchemy==2.1.9`, `alembic==1.20.1`, `psycopg==3.3.9`, `psycopg2-binary==2.9.13`
  - `pytest==9.2.0`, `httpx==0.28.1`, `faker==40.69.0`, `pyyaml==6.0.4`, `python-multipart==0.0.34`

### 1.4 Wiring Step 2 Structure to `openapi.yaml`
- **`backend/app/core/config.py`**:
  - Set `API_V1_STR: str = ""` so endpoints mount at root paths matching `openapi.yaml` (`/health`, `/auth/signup`, `/auth/login`, `/auth/me`).
  - Set `PROJECT_NAME = "PollSentry API"`, `VERSION = "0.1.0"`, and `BACKEND_CORS_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]`.
  - Added safe local defaults for Supabase and Postgres settings so the app boots locally for `/health` without requiring a committed `.env`.
- **`backend/app/schemas/health.py`**:
  - Added `HealthResponse(BaseModel)` with `ok: bool = True` matching `#/components/schemas/HealthResponse` in `openapi.yaml`.
- **`backend/app/api/routes/utils.py`**:
  - Replaced template `/utils/health-check/` with `GET /health` returning `HealthResponse(ok=True)` (`{"ok": true}`).
- **`backend/app/api/main.py` & `backend/app/main.py`**:
  - Removed the template's `/items` placeholder router from `api_router` and mounted `utils.router` at root.
  - Set `openapi_url="/openapi.json"` and kept `GET /` returning `{"service": settings.PROJECT_NAME, "ok": True, "health": "/health"}`.
- **Template compatibility fix (`backend/app/schemas/auth.py`)**:
  - Updated `from gotrue import User, UserAttributes` (broken in `supabase==2.34.1`) to `from supabase_auth import User, UserAttributes` after verifying `supabase_auth.types.User` and `UserAttributes` in `backend/.venv`.
- **Tests (`backend/tests/conftest.py`, `backend/tests/test_main.py`)**:
  - Removed the template's `autouse=True` `global_cleanup` fixture that attempted to connect to a live Supabase Admin API on every test run.
  - Added `test_health` (`GET /health` -> `200 {"ok": True}`) and `test_openapi_yaml_wired` (verifies `openapi.yaml` and live `/openapi.json` both define `/health`).

### 1.5 Step 2 Verification Results
- **`pytest`:** `backend\.venv\Scripts\python.exe -m pytest backend/tests/test_main.py -v` -> `2 passed in 0.28s` (`test_health`, `test_openapi_yaml_wired`).
- **Live Uvicorn HTTP probe:** Started `uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000`, probed `http://127.0.0.1:8000/health`:
  - `GET /health STATUS: 200`
  - `GET /health BODY: {"ok":true}`
  - Terminated Uvicorn cleanly after the probe.

---

## 2. Backend Step 3 — Supabase Auth, JWT Protection, and Role Isolation

### 2.1 FastAPI & Supabase Skill Guidelines Applied
- Used `Annotated[..., Depends(...)]` dependency injection patterns from `.agents/skills/fastapi/references/dependencies.md` and Pydantic rules from `references/pydantic.md`.
- Applied the `.agents/skills/supabase/SKILL.md` security checklist rule: **never trust user-editable `user_metadata` for JWT authorization** — read `role` exclusively from server-controlled `app_metadata`.

### 2.2 Files Created or Updated in Step 3
- **`backend/app/core/errors.py`** (created):
  - Added `ErrorResponse` (`code`, `message`, `details`) matching `#/components/schemas/ErrorResponse` in `openapi.yaml`.
  - Added `ApiError` exception class carrying `status_code`, `code`, `message`, `details`.
- **`backend/app/main.py`** (updated):
  - Registered `@app.exception_handler(ApiError)` and `@app.exception_handler(RequestValidationError)` (`422 VALIDATION_ERROR`) so errors consistently match `openapi.yaml`.
- **`backend/app/schemas/auth.py`** (updated):
  - Replaced template placeholder schemas with PollSentry schemas matching `openapi.yaml`:
    - `Role = Literal["voter", "observer", "admin"]`
    - `UserOut` (`id`, `email`, `role`, `polling_unit_code`, `created_at`)
    - `SignupRequest` (`email`, `password` min length 8, `role = "voter"`, `polling_unit_code = None`)
    - `LoginRequest` (`email`, `password`)
    - `AuthResponse` (`access_token`, `token_type = "bearer"`, `user`)
- **`backend/app/core/auth.py`** (updated):
  - `get_supabase_client()` creates an `AsyncClient` via `supabase._async.client.create_client`.
  - `bearer_scheme = HTTPBearer(auto_error=False)` + `get_current_user()` validates Bearer JWT via `await supabase_client.auth.get_user(jwt=...)` and raises `ApiError(401, "UNAUTHORIZED", ...)` on missing/invalid tokens.
  - `extract_user_out()` reads `role` only from `app_metadata` (defaulting to `"voter"` if absent/invalid).
  - `require_roles(*allowed_roles)` dependency factory raises `ApiError(403, "ROLE_NOT_ALLOWED", ...)` when a user's role is not allowed, exporting `CurrentUser`, `ReporterUser` (`voter`, `observer`, `admin`), `ObserverUser` (`observer`), and `AdminUser` (`admin`).
- **`backend/app/api/deps.py` & `backend/app/schemas/__init__.py` & `backend/app/api/main.py`** (updated):
  - Exported the new auth dependencies and schemas, and mounted `auth.router` into `api_router`.
- **`backend/app/api/routes/auth.py`** (created):
  - `POST /auth/signup` (`201`, `AuthResponse`): rejects `role == "admin"` with `400 ROLE_NOT_ALLOWED`, creates user via `supabase_client.auth.admin.create_user` with `app_metadata={"role": payload.role, "polling_unit_code": payload.polling_unit_code}`, maps duplicate emails to `409 EMAIL_ALREADY_EXISTS`, and signs in to return the JWT.
  - `POST /auth/login` (`200`, `AuthResponse`): authenticates via `supabase_client.auth.sign_in_with_password`, returning `401 INVALID_CREDENTIALS` on failure.
  - `GET /auth/me` (`200`, `UserOut`): JWT-protected endpoint returning the authenticated `CurrentUser`.
- **`backend/app/utils/__init__.py`** (updated):
  - Guarded `custom_generate_unique_id` so routes without `tags` fall back to `route.name` instead of raising `IndexError`.
- **`openapi.yaml`** (updated):
  - Added `GET /auth/me` (with `BearerAuth` and `401 UNAUTHORIZED` response) to keep the contract aligned with the backend.
- **`backend/tests/test_auth.py`** (created):
  - Uses `app.dependency_overrides[get_supabase_client]` with an in-memory `FakeSupabaseClient` (since no live Supabase project/`.env` is configured yet on this machine) plus temporary `include_in_schema=False` role-check probe routes (`ReporterUser`, `ObserverUser`, `AdminUser`).
  - Verified:
    1. Missing/forged Bearer tokens on `GET /auth/me` return `401 UNAUTHORIZED`.
    2. Self-signup with `role="admin"` returns `400 ROLE_NOT_ALLOWED`; duplicate email signup returns `409 EMAIL_ALREADY_EXISTS`.
    3. Wrong password login returns `401 INVALID_CREDENTIALS`.
    4. Two-account isolation: `voter@pollsentry.ng` JWT returns `voter` on `/auth/me` and `200` on `ReporterUser`, and is rejected (`403 ROLE_NOT_ALLOWED`) on `ObserverUser` and `AdminUser`; `observer1@pollsentry.ng` JWT accesses `ObserverUser` (`200`) and is rejected (`403 ROLE_NOT_ALLOWED`) on `AdminUser`.
    5. Forged `user_metadata={"role": "admin"}` cannot escalate `app_metadata={"role": "voter"}`.

### 2.3 Step 3 Verification Results
- **`pytest`:** `backend\.venv\Scripts\python.exe -m pytest backend/tests/test_main.py backend/tests/test_auth.py -v` -> `5 passed in 0.40s`:
  - `test_health PASSED`
  - `test_openapi_yaml_wired PASSED`
  - `test_unauthenticated_rejected PASSED`
  - `test_signup_login_and_two_account_role_isolation PASSED`
  - `test_user_metadata_cannot_escalate_role PASSED`
- **Live Uvicorn route & auth check:**
  - `LIVE ROUTES: ['/', '/auth/login', '/auth/me', '/auth/signup', '/health']`
  - `UNAUTH /auth/me: 401 {"code":"UNAUTHORIZED","message":"Authentication required.","details":null}`

---

## 3. Current Backend File Inventory (Modified / Created Since Backend Step 2)

- `.env.example` (created)
- `.gitignore` (updated for `.venv/`, `__pycache__/`, `*.pyc`, `.pytest_cache/`)
- `openapi.yaml` (updated to add `GET /auth/me`)
- `backend/` (scaffolded from `AtticusZeller/fastapi_supabase_template`, with edits to):
  - `backend/app/main.py`
  - `backend/app/api/main.py`
  - `backend/app/api/deps.py`
  - `backend/app/api/routes/auth.py`
  - `backend/app/api/routes/utils.py`
  - `backend/app/core/auth.py`
  - `backend/app/core/config.py`
  - `backend/app/core/errors.py`
  - `backend/app/schemas/__init__.py`
  - `backend/app/schemas/auth.py`
  - `backend/app/schemas/health.py`
  - `backend/app/utils/__init__.py`
  - `backend/tests/conftest.py`
  - `backend/tests/test_main.py`
  - `backend/tests/test_auth.py`
  - `backend/.venv/` (local Python 3.14.7 virtual environment, gitignored)

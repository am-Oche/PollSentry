# PollSentry Backend Handover (For Frontend Lead)

## 1. Local & Production Wiring
- **API contract:** `openapi.yaml` in repo root.
- **Local backend URL:** `http://127.0.0.1:8000`
- **Health endpoint:** `GET /health` -> `{"ok": true}`
- **CORS:** Set `BACKEND_CORS_ORIGINS` to your Vercel URL and `http://localhost:5173`.

## 2. Authentication & Roles
- Send `Authorization: Bearer <access_token>` returned by `POST /auth/signup` or `POST /auth/login`.
- Roles (`voter`, `observer`, `admin`) live in Supabase `app_metadata.role` and are returned on `user.role` and `GET /auth/me`.
- `POST /auth/signup` rejects `role: "admin"` with `400 ROLE_NOT_ALLOWED`. The first admin comes from `FIRST_SUPERUSER` and `FIRST_SUPERUSER_PASSWORD`: every time a live server starts, it creates that account or sets its password to match. It needs 12 to 72 characters, never changes an account that is not already an admin, and does not run on a local machine. Look for `Admin sync:` in the server log. Other admins are made in Supabase Auth (`app_metadata.role = "admin"`).
- Signing up with `role: "observer"` gives a **voter** account with `observer_status: "pending"`. A team admin approves it on the Team admin screen (`PATCH /admin/observers/{user_id}/access`). Observer accounts made before this rule also wait for approval.

## 3. Enforced Backend Rules & Error Codes
All rule errors return JSON matching `#/components/schemas/ErrorResponse`:
`{"code": "<ERROR_CODE>", "message": "...", "details": ...}`

- `401 UNAUTHORIZED`: Missing/invalid Bearer JWT.
- `403 ROLE_NOT_ALLOWED`: Voter calling `/confirm`, `/notice-check`, `/alert`, or non-admin calling `/admin/*` or `/evidence-pack`.
- `403 SELF_CONFIRMATION_FORBIDDEN`: Original reporter attempting `POST /reports/{id}/confirm`.
- `403 SAME_PERSON_FORBIDDEN`: Second account of the reporter (same mailbox, or a phone the reporter signed in from) confirming, rejecting, reviewing or sending the All-Clear.
- `409 ALERT_BEFORE_CONFIRM`: Calling `POST /reports/{id}/alert` before observer confirmation.
- `409 NOTICE_CHECK_REQUIRED`: Calling `POST /reports/{id}/alert` before `POST /reports/{id}/notice-check`.
- `409 DUPLICATE_CONFIRMATION`: Same observer confirming the same report twice.
- `422 UNSUPPORTED_LANGUAGE`: Unsupported `?lang=` on `GET /alerts`.

## 4. Remaining Live Cloud Steps (Requires Credentials & Recording)
Because local Docker, Supabase CLI, and cloud credentials are not configured on this workstation yet:
1. Create a free Supabase project and run:
   - `backend/supabase/migrations/0001_init_pollsentry.sql`
   - `backend/supabase/migrations/0002_storage_buckets.sql`
   - `backend/supabase/migrations/0003_steps14_15.sql`
   - `backend/supabase/migrations/0004_demo_mode.sql`
   - `backend/supabase/migrations/0005_all_clear.sql`
   - `backend/supabase/migrations/0006_observer_checkins.sql`
   - `backend/supabase/migrations/0007_report_witnesses.sql`
   - `backend/supabase/migrations/0008_demo_users_fk.sql`
   - `backend/supabase/migrations/0009_lock_direct_access.sql`
   - `backend/supabase/migrations/0010_all_good_taps.sql`
   - `backend/supabase/migrations/0011_anonymous_withdraw.sql`
   - `backend/supabase/migrations/0012_observer_approval.sql`
2. Deploy `backend/` on Render free tier using `render.yaml` + real Supabase/Postgres env vars.
3. Record the 2-minute walkthrough (`signup -> report -> confirm by second account -> alert` against the live backend URL) and add the repo/PR link + live URL here.

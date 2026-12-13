# PollSentry

**Report · Confirm · Alert** — Track 4, AI4Elections Hackathon 2026 (Rise Networks, Nigeria).

1. **Report** — A voter or observer reports a polling unit issue (type, severity, polling unit, text, photo/video, voice note, map pin). Photo SHA-256 runs silently on upload.
2. **Confirm** — A **different** observer confirms the report and runs Notice Checker against hand-checked official notices. One person alone can never trigger an alert.
3. **Alert** — Only after confirmation and notice check, voters see a short, calm Pidgin alert (`pcm` default, plus `ha`, `yo`, `ig`, `en`) on the public alerts endpoint with no reporter identity exposed.

> **Important:** PollSentry does **not** send reports to INEC, and INEC does **not** have a login or live access.

---

## API Contract & Architecture

- Shared API contract: [`openapi.yaml`](openapi.yaml)
- Backend (`backend/`): FastAPI + SQLModel + Alembic + Supabase (Auth, Postgres, private Storage) + `bh-fastapi-audit`
- Frontend (`src/`): React + TypeScript + Vite + Tailwind + plain Leaflet (BSD-2) + OpenStreetMap

---

## Environment Variables

Copy `.env.example` to `.env` locally (never commit `.env` or real secrets):

| Variable | Purpose |
| --- | --- |
| `DOMAIN` | Host domain (`localhost` locally) |
| `ENVIRONMENT` | `local`, `staging`, or `production` |
| `PROJECT_NAME` | API title (`PollSentry API`) |
| `BACKEND_CORS_ORIGINS` | Comma-separated frontend origins (e.g. `http://localhost:5173`) |
| `SECRET_KEY` | App secret key |
| `SUPABASE_URL` | Supabase project API URL |
| `SUPABASE_KEY` | Supabase `service_role` key (server-side only; never expose to browser) |
| `POSTGRES_SERVER` | Supabase Postgres host |
| `POSTGRES_PORT` | Postgres port (`5432` or `54322`) |
| `POSTGRES_DB` | Postgres database name (`postgres`) |
| `POSTGRES_USER` | Postgres user |
| `POSTGRES_PASSWORD` | Postgres password |
| `FIRST_SUPERUSER` | First admin email (`admin@pollsentry.ng`) |
| `FIRST_SUPERUSER_PASSWORD` | First admin password, 12 to 72 characters. To change it, change this value and redeploy; the live server updates Supabase when it starts. |
| `VITE_API_URL` | Frontend only: address of the live backend (default `http://127.0.0.1:8000`). The live backend must list the frontend address in `BACKEND_CORS_ORIGINS`. |

---

## Running the Backend Locally

```powershell
# 1. Create virtual environment & install dependencies
python -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -e ./backend pytest httpx faker

# 2. Run API server on http://127.0.0.1:8000
backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --reload

# 3. Verify health endpoint
curl http://127.0.0.1:8000/health
# {"ok":true}
```

### Running Backend Tests & Audit Verification

```powershell
# Run full backend pytest suite
backend\.venv\Scripts\python.exe -m pytest backend/tests -v

# Verify database hash-chained audit_log
backend\.venv\Scripts\python.exe -m app.services.audit

# Verify bh-fastapi-audit JSONL integrity log
backend\.venv\Scripts\bh-audit.exe --source file --path backend/.local_storage/audit_events.jsonl
```

---

## Database Setup (Supabase Free Tier)

> **Reminder:** Supabase free tier pauses after 1 week of inactivity — wake the project before Demo Day.

Apply all 11 SQL migrations in order in the Supabase SQL Editor (do not use Alembic on Supabase: it does not enable RLS or create the storage buckets):

1. [`backend/supabase/migrations/0001_init_pollsentry.sql`](backend/supabase/migrations/0001_init_pollsentry.sql) — creates all 9 tables (`users`, `reports`, `confirmations`, `notices`, `notice_checks`, `alerts`, `audit_log`, `polling_units`, `report_media`), FK indexes, RLS policies, self-confirmation & append-only triggers, and seed data.
2. [`backend/supabase/migrations/0002_storage_buckets.sql`](backend/supabase/migrations/0002_storage_buckets.sql) — creates the 3 private storage buckets (`photos`, `videos`, `voice`).
3. [`backend/supabase/migrations/0003_steps14_15.sql`](backend/supabase/migrations/0003_steps14_15.sql) — second review, face blur and photo metadata columns.
4. [`backend/supabase/migrations/0004_demo_mode.sql`](backend/supabase/migrations/0004_demo_mode.sql) — demo flag on reports.
5. [`backend/supabase/migrations/0005_all_clear.sql`](backend/supabase/migrations/0005_all_clear.sql) — All-Clear messages.
6. [`backend/supabase/migrations/0006_observer_checkins.sql`](backend/supabase/migrations/0006_observer_checkins.sql) — observer check-ins.
7. [`backend/supabase/migrations/0007_report_witnesses.sql`](backend/supabase/migrations/0007_report_witnesses.sql) — "I saw it too" witnesses.
8. [`backend/supabase/migrations/0008_demo_users_fk.sql`](backend/supabase/migrations/0008_demo_users_fk.sql) — lets the two demo users exist without a Supabase Auth account.
9. [`backend/supabase/migrations/0009_lock_direct_access.sql`](backend/supabase/migrations/0009_lock_direct_access.sql) — blocks direct access to report data, so only the backend can read or change it.
10. [`backend/supabase/migrations/0010_all_good_taps.sql`](backend/supabase/migrations/0010_all_good_taps.sql) — "All good here" taps and queue length.
11. [`backend/supabase/migrations/0011_anonymous_withdraw.sql`](backend/supabase/migrations/0011_anonymous_withdraw.sql) — anonymous reports and withdraw codes; also allows the pending-rejection status.
12. [`backend/supabase/migrations/0012_observer_approval.sql`](backend/supabase/migrations/0012_observer_approval.sql) — lets the audit log record observer approvals. Run before deploying the new backend.

### Seeded Data

- **10 Abuja / FCT Polling Units (`polling_units`):**
  - `FCT/AMAC/01/001` — Wuse II Primary School (`AMAC`)
  - `FCT/AMAC/02/004` — Garki Model Primary School (`AMAC`)
  - `FCT/AMAC/03/012` — Maitama GSS Gate (`AMAC`)
  - `FCT/AMAC/04/007` — Gwarinpa Estate Primary School (`AMAC`)
  - `FCT/AMAC/05/003` — Nyanya Market Square (`AMAC`)
  - `FCT/AMAC/06/009` — Lugbe FHA Primary School (`AMAC`)
  - `FCT/AMAC/07/015` — Utako Motor Park Junction (`AMAC`)
  - `FCT/BWR/01/002` — Kubwa Phase II Primary School (`Bwari`)
  - `FCT/BWR/02/006` — Bwari Town Hall (`Bwari`)
  - `FCT/GWG/01/008` — Gwagwalada Central Primary School (`Gwagwalada`)
- **6 Demo-Sample INEC Reference Notices (`notices`):**
  1. `[Demo Sample] INEC Voter Education: Voting Hours (8:30 AM - 2:30 PM)` — `https://www.inecnigeria.org/voters/education`
  2. `[Demo Sample] INEC PVC & BVAS Accreditation Guidelines` — `https://www.inecnigeria.org/press/devolution-of-permanent-voter-card-pvc-collection-to-registration-areas-wards-na`
  3. `[Demo Sample] INEC Polling Unit Locator & Relocations` — `https://cvr.inecnigeria.org/locator`
  4. `[Demo Sample] INEC IReV Public Portal` — `https://inecelectionresults.ng/`
  5. `[Demo Sample] INEC Election Calendar & Anti-Vote-Buying Conduct` — `https://www.inecnigeria.org/elections/calendar`
  6. `[Demo Sample] INEC Off-Cycle 2026 & Priority Voter Access` — `https://www.inecnigeria.org/elections/off-cycle-2026`

---

## Deploying Backend (Free Tier)

### Docker (Local or Container Host)

```bash
docker build -t pollsentry-backend ./backend
docker run --rm -p 8000:8000 --env-file .env pollsentry-backend
```

### Render Free Tier

[`render.yaml`](render.yaml) configures a Render `free` Docker web service using `backend/Dockerfile` with `healthCheckPath: /health`:
1. Push this repo to GitHub.
2. Create a Blueprint / Web Service on Render pointing to `render.yaml`.
3. Fill in the prompted `sync: false` env vars (`BACKEND_CORS_ORIGINS`, `SUPABASE_URL`, `SUPABASE_KEY`, `POSTGRES_*`, `FIRST_SUPERUSER_PASSWORD`).
4. Verify `GET https://<your-render-url>/health` returns `{"ok": true}`.

---

## Guided Demo

Tap **Try demo** on the first page. A voice tells the story in 10 steps as voter, then observer, then team admin, on sample data only. Each step moves on by itself when its voice ends. **Pause**, **Back**, **Next** and **Restart** are on the card, and the words always stay visible in case the sound does not load.

While the voice speaks, a small ring moves to the thing it talks about, scrolls it into view, lights it up, and taps or types sample words like a person would. The moves are the `cues` beside each script. A real tap on the app stops the guide so the person can drive; **Play** opens the step again. Each run adds one sample report, so tap **Restart** before showing the demo to get clean data.

The words are in `src/data/demo-tour.ts`; the sound files are `public/audio/demo/<lang>-1.mp3` to `<lang>-10.mp3`. English is there. To add Pidgin, record all 10 with a real person (never a computer voice), save them as `pcm-1.mp3` to `pcm-10.mp3`, and add `'pcm'` to `VOICE_LANGS` in that file. Until then Pidgin cards say that the voice is English.

## Implemented Endpoints

- `GET /health` — health check (`{"ok": true}`)
- `POST /auth/signup`, `POST /auth/login`, `GET /auth/me`, `PATCH /auth/me` (change your own name only) — Supabase Auth (`voter`, `observer`, `admin`; admin self-signup blocked)
- `POST /auth/observer-request`, `GET /admin/observers`, `PATCH /admin/observers/{user_id}/access` — anyone can ask to be an observer; only a team admin can approve
- `GET /polling-units?q=&lat=&lng=&limit=` — search-as-you-type + GPS nearest-first
- `POST /reports`, `GET /reports`, `GET /reports/{id}` — report creation with silent SHA-256 photo hash + private media upload
- `POST /reports/{id}/confirm` — different observer only (`403 SELF_CONFIRMATION_FORBIDDEN` for reporter, `403 SAME_PERSON_FORBIDDEN` for the reporter's second account)
- `POST /reports/{id}/reject` — different observer only; sets `status = "rejected"` with a `reason` (`REPORT_REJECTED` audit row)
- `POST /reports/{id}/notice-check` — returns `matched` (title + `source_url`) or `unverified`
- `POST /reports/{id}/alert` — allowed only after `confirmed` + notice check (`409 FAKE_NOTICE_UNVERIFIED` if `category == "fake_inec_notice"` and check is `unverified`)
- Rate limiting (`slowapi`, MIT): `POST /auth/signup` (`5/minute`), `POST /auth/login` (`10/minute`), `POST /reports` (`10/minute`) -> `429 RATE_LIMIT_EXCEEDED`
- `GET /alerts?lang=pcm|ha|yo|ig|en` — public alerts with no reporter identity
- `GET /media/{bucket}/{report_id}/{filename}` — app playback/view for `photos`, `videos`, `voice`
- `GET /admin/reports`, `GET /reports/{id}/evidence-pack` — admin-only filters and downloadable JSON evidence pack

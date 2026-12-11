# PollSentry — Demo Mode & Alert Share Report

**Workspace:** `c:\Users\daven\PollSentry`  
**Scope:** Demo Mode (backend DB isolation, migrations, OpenAPI contract, frontend UI + offline fallback) and generic Alert sharing (`navigator.share` with clipboard fallback).  
**Baseline Commit:** `ae701e8` (`Frontend: screens wired to API`, pushed to `origin/main` along with Backend Step 14 `76fcab0` and Step 15 `8f61e11`).

---

## 1. Summary of What Was Built

### 1.1 Contract, Database Isolation & Migrations
- **`openapi.yaml`**:
  - Added `is_demo` (`boolean`, default `false`) on `ReportSummary`.
  - Added `DemoResetResponse` schema and isolated `/demo/*` endpoints (`POST /demo/reset`, `GET /demo/reports`, `POST /demo/reports`, `GET /demo/reports/{id}`, `POST /demo/reports/{id}/confirm`, `POST /demo/reports/{id}/reject`, `POST /demo/reports/{id}/notice-check`, `POST /demo/reports/{id}/alert`, `GET /demo/alerts`).
- **Models & Migrations (`backend/app/models/tables.py`, `backend/app/alembic/versions/0004_demo_mode.py`, `backend/supabase/migrations/0004_demo_mode.sql`)**:
  - Added `is_demo` (indexed boolean, default `false`) and `demo_cleared_at` (`timestamptz`, nullable) on `reports`.
- **Strict Real vs Demo Isolation (`backend/app/api/routes/reports.py`, `backend/app/api/routes/alerts.py`)**:
  - Real endpoints (`GET /reports`, `GET /reports/{id}`, `GET /alerts`, `GET /admin/reports`, `GET /reports/{id}/evidence-pack`, `GET /reports/rejected-pending-review`) filter `is_demo == False` so demo data never mixes with real election data.
- **Demo Endpoints & Service (`backend/app/api/routes/demo.py`, `backend/app/services/demo.py`)**:
  - Supports no-login demo reporting as `demo-voter@pollsentry.ng` (`22222222-0000-4000-8000-000000000001`).
  - Supports confirming/rejecting/notice-checking/alerting as `demo-observer@pollsentry.ng` (`22222222-0000-4000-8000-000000000002`), enforcing `confirmer != reporter` (`403 SELF_CONFIRMATION_FORBIDDEN`), confirmed + notice-check gating, and `fake_inec_notice` matched-notice gating.
  - Supports 5-language alerts (`pcm`, `ha`, `yo`, `ig`, `en`).
  - `POST /demo/reset` soft-clears active demo reports via `demo_cleared_at` (never mutating or deleting append-only `audit_log` rows) and restores seeded demo reports, confirmations, notice checks, and calm alert.

### 1.2 Frontend Demo Mode & Generic Share
- **Store & API Routing (`src/stores/demo-store.ts`, `src/lib/api.ts`, `src/mocks/api.ts`)**:
  - Persists Demo Mode toggle in `localStorage` (`pollsentry_demo_mode_v1`, default OFF).
  - Routes Demo Mode requests to `/demo/*` on the FastAPI backend and falls back to `localStorage`-persisted `src/mocks/api.ts` only when the backend server is unreachable (re-throwing domain `ApiError`s).
- **Shell, Banner & Screens (`src/components/layout/pollsentry-shell.tsx`, `src/components/layout/app-sidebar.tsx`, `src/routes/*.tsx`)**:
  - Added header `Demo` / `Demo ON` toggle and Landing hero `"Try Demo Mode (No Login)"` button (`src/routes/index.tsx`).
  - While ON, displays a high-contrast `DEMO MODE` banner with **Reset Demo** and **Exit** buttons, allows reporting without login (`src/routes/report.tsx`), confirms/checks/alerts as Demo Observer while enforcing the two-person rule (`src/routes/confirm.tsx`), isolates TanStack Query cache keys by `demoEnabled`, and blocks Admin mixing (`src/routes/admin.tsx`).
- **Generic Alert Share (`src/routes/alerts.tsx`)**:
  - Replaced the WhatsApp-only share link with a generic **Share Alert** button using `navigator.share` and clipboard copy fallback.

---

## 2. Verification Results

### 2.1 `npm run build` Output
```text
> shadcn-admin@2.2.1 build
> tsc -b && vite build

vite v8.0.8 building client environment for production...
✓ 2014 modules transformed.
dist/index.html                           3.01 kB │ gzip:  0.96 kB
...
dist/assets/index-BjqPBwqw.js           285.62 kB │ gzip: 89.05 kB
✓ built in 9.41s
```

### 2.2 Backend Tests (`pytest`) Output
```text
============================= test session starts =============================
platform win32 -- Python 3.14.7, pytest-9.2.0, pluggy-1.7.0 -- C:\Users\daven\PollSentry\backend\.venv\Scripts\python.exe
collecting ... collected 32 items

backend\tests\test_admin_and_evidence.py::test_admin_dashboard_and_evidence_pack_export PASSED [  3%]
backend\tests\test_alerts.py::test_alert_gating_and_public_get_alerts PASSED [  6%]
backend\tests\test_audit.py::test_audit_log_chain_valid_and_detects_tampering PASSED [  9%]
backend\tests\test_audit.py::test_bh_fastapi_audit_middleware_and_cli_verify PASSED [ 12%]
backend\tests\test_auth.py::test_unauthenticated_rejected PASSED         [ 15%]
backend\tests\test_auth.py::test_signup_login_and_two_account_role_isolation PASSED [ 18%]
backend\tests\test_auth.py::test_user_metadata_cannot_escalate_role PASSED [ 21%]
backend\tests\test_confirm_and_notice.py::test_confirm_requires_different_observer PASSED [ 25%]
backend\tests\test_confirm_and_notice.py::test_notice_checker_matched_and_unverified PASSED [ 28%]
backend\tests\test_database.py::test_nine_tables_and_fk_indexes_defined PASSED [ 31%]
backend\tests\test_database.py::test_create_tables_and_idempotent_seed PASSED [ 34%]
backend\tests\test_database.py::test_supabase_sql_migration_complete PASSED [ 37%]
backend\tests\test_database.py::test_alembic_offline_sql_generation PASSED [ 40%]
backend\tests\test_demo_mode.py::test_demo_mode_full_flow_isolation_and_reset PASSED [ 43%]
backend\tests\test_e2e_checklist.py::test_full_e2e_step12_checklist PASSED [ 46%]
backend\tests\test_main.py::test_health PASSED                           [ 50%]
backend\tests\test_main.py::test_openapi_yaml_wired PASSED               [ 53%]
backend\tests\test_reports_and_units.py::test_polling_units_search_and_gps_nearest PASSED [ 56%]
backend\tests\test_reports_and_units.py::test_create_list_and_get_report_with_photo_sha256 PASSED [ 59%]
backend\tests\test_step13_fixes.py::test_seeded_notices_labeled_and_use_real_inec_domains PASSED [ 62%]
backend\tests\test_step13_fixes.py::test_fake_inec_notice_requires_matched_check_before_alert PASSED [ 65%]
backend\tests\test_step13_fixes.py::test_observer_reject_marks_report_rejected_with_reason PASSED [ 68%]
backend\tests\test_step13_fixes.py::test_rate_limiting_on_signup_login_and_reports PASSED [ 71%]
backend\tests\test_step14_second_review.py::test_reject_sets_pending_review_and_blocks_confirm_alert_and_non_toggle_observer PASSED [ 75%]
backend\tests\test_step14_second_review.py::test_second_observer_agree_finalizes_rejected_and_audit_chain_valid PASSED [ 78%]
backend\tests\test_step14_second_review.py::test_second_observer_overturn_returns_to_reported_and_different_observer_confirms PASSED [ 81%]
backend\tests\test_step15_face_blur_gps.py::test_exif_gps_stripped_from_stored_blurred_photo PASSED [ 84%]
backend\tests\test_step15_face_blur_gps.py::test_large_photo_shrunk_to_max_1280px_and_target_size PASSED [ 87%]
backend\tests\test_step15_face_blur_gps.py::test_face_blur_public_vs_observer_original_and_unblur_flow PASSED [ 90%]
backend\tests\test_step15_face_blur_gps.py::test_no_face_photo_and_face_detection_failure_do_not_crash PASSED [ 93%]
backend\tests\test_storage_and_voice.py::test_voice_upload_playback_and_private_buckets PASSED [ 96%]
backend\tests\test_storage_and_voice.py::test_supabase_storage_buckets_sql_migration PASSED [100%]

======================= 32 passed, 5 warnings in 41.25s =======================
```

### 2.3 Phone-Width (390px) Screenshots
Verified at `390x844` (`scrollWidth=390, innerWidth=390` on all 5 screens) against live FastAPI (`/demo/*` + SQLite) and `vite preview` on port `5173`, including switching alerts through `pcm`, `ha`, `yo`, `ig`, `en` and clicking **Reset Demo**:
- Demo Mode OFF: `C:\Users\daven\.gemini\antigravity\brain\7416266e-6fbc-4f18-b3c9-b02995ece16a\shot-1-demo-off-390.png`
- Demo Mode ON with banner: `C:\Users\daven\.gemini\antigravity\brain\7416266e-6fbc-4f18-b3c9-b02995ece16a\shot-2-demo-on-banner-390.png`
- Report in demo: `C:\Users\daven\.gemini\antigravity\brain\7416266e-6fbc-4f18-b3c9-b02995ece16a\shot-3-report-demo-390.png`
- Confirm in demo: `C:\Users\daven\.gemini\antigravity\brain\7416266e-6fbc-4f18-b3c9-b02995ece16a\shot-4-confirm-demo-390.png`
- Alert in demo: `C:\Users\daven\.gemini\antigravity\brain\7416266e-6fbc-4f18-b3c9-b02995ece16a\shot-5-alert-demo-390.png`

### 2.4 `git diff --stat`
```text
 backend/app/api/main.py                    |   3 +-
 backend/app/api/routes/alerts.py           |   1 +
 backend/app/api/routes/reports.py          | 210 +++++++++++++++++-----
 backend/app/main.py                        |   2 +-
 backend/app/models/tables.py               |   4 +
 backend/app/schemas/reports.py             |  13 ++
 backend/tests/test_database.py             |   2 +
 openapi.yaml                               | 279 +++++++++++++++++++++++++++++
 src/components/layout/app-sidebar.tsx      |  24 ++-
 src/components/layout/pollsentry-shell.tsx | 234 ++++++++++++++++++------
 src/components/leaflet-map.tsx             |   1 +
 src/lib/api.ts                             | 190 +++++++++++++++++++-
 src/mocks/api.ts                           | 199 ++++++++++++++------
 src/routes/admin.tsx                       |  28 ++-
 src/routes/alerts.tsx                      |  62 +++++--
 src/routes/confirm.tsx                     |  46 +++--
 src/routes/index.tsx                       |  42 ++++-
 src/routes/map.tsx                         |  11 +-
 src/routes/report.tsx                      |  23 ++-
 19 files changed, 1160 insertions(+), 214 deletions(-)
```

New untracked files added for Demo Mode:
- `backend/app/alembic/versions/0004_demo_mode.py`
- `backend/supabase/migrations/0004_demo_mode.sql`
- `backend/app/api/routes/demo.py`
- `backend/app/services/demo.py`
- `backend/tests/test_demo_mode.py`
- `src/stores/demo-store.ts`

---

## 3. Honest Gaps
1. **`POLLSENTRY-DESIGN.md` absent:** No `POLLSENTRY-DESIGN.md` file existed in the repo, so existing theme tokens (`src/styles/theme.css`) and fonts (`Inter`, `Manrope`) were preserved.
2. **Live Supabase Postgres migration not executed locally:** No `.env` or local Supabase Postgres instance (`localhost:54322`) is running on this machine. The migration was verified via `test_alembic_offline_sql_generation`, `test_supabase_sql_migration_complete`, and SQLite runtime tests — not against a live Supabase Postgres server. In Supabase Postgres (`0001_init_pollsentry.sql`), `public.users.id` references `auth.users(id)`, so before using backend `/demo/*` directly against Supabase Postgres, apply `0004_demo_mode.sql` and ensure the two demo UUIDs (`22222222-0000-4000-8000-000000000001` and `22222222-0000-4000-8000-000000000002`) exist in `auth.users` (if backend `/demo/*` fails with 5xx or is unreachable, the frontend falls back to `src/mocks/api.ts`).
3. **`navigator.share` in headless Chromium & offline map tiles:** Headless desktop Chrome used for the 390px screenshots does not expose `navigator.share` (so the **Share Alert** button uses the clipboard-copy fallback path there), and OpenStreetMap tile images returned `ERR_NAME_NOT_RESOLVED` inside the offline sandbox.
4. **Playwright run timing:** The Playwright 390px capture ran prior to removing the duplicated path block in `openapi.yaml`; `npm run build` and all 32 `pytest` tests were re-run and passed after that final edit.

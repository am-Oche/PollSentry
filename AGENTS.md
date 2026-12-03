# AGENTS.md — PollSentry (read this first, every session)

## 0. Source of truth
- Specs live in `/docs`: `pollsentry-master-prompt.md` and `pollsentry-ayo-backend-full-md.md`.
- If the two docs or this file disagree, THIS FILE wins. Inside the docs, the "LOCKED CHANGE — 3 Dec 2026" blocks win over everything below them.
- Never guess. If something is unclear, write the question in `QUESTIONS.md` and continue with the safest option that does not add features.

## 1. Product (one paragraph)
PollSentry, Track 4, AI4Elections Hackathon 2026 (Rise Networks, Nigeria). Exactly 3 steps:
1. **Report** — a VOTER reports a problem at a polling unit (type, severity, polling unit, text, photo/video, voice note, draggable map pin).
2. **Confirm** — an OBSERVER confirms. One person alone can NEVER trigger an alert. Notice Checker is shown here. Photo SHA-256 runs silently.
3. **Alert** — only after confirm, voters see a short calm Pidgin alert. No SMS.

Deadline: public repo + working demo 13 Dec 2026. Demo Day 15–16 Dec 2026. Budget: ₦0.

## 2. Resolved decisions (these override conflicting text in the docs)
- **Roles:** `voter`, `observer`, `admin`. (Ignore the old "reporter / admin" wording.)
  - Voters and observers can both create reports.
  - Only an observer can confirm, and never their own report.
  - Admin = PollSentry team only.
- **Not users:** INEC, party agents, police, journalists. No logins, no buttons for them.
- **Never claim or build:** anything that sends data to INEC, or says INEC uses this. Never copy any code from Votex AI.
- **UI languages:** English + Pidgin switcher. Alert text is stored in Pidgin (default), Hausa, Yoruba, Igbo; `GET /alerts?lang=` returns the chosen one. Voice alerts = pre-recorded human audio files only (no AI TTS for Nigerian languages). If recordings are missing, hide the speaker button. Text alert always works.
- **Screens:** exactly 5 (0 Landing, 1 Report, 2 Map, 3 Confirm, 4 Alert) plus an admin view. The observer dashboard (grouping + danger level) is a TAB inside Screen 3, not a new screen.
- **Danger level:** plain count rule. Low = 1 confirmed, Medium = 2, High = 3+ confirmed for same problem in same area. `GROUP BY` only. No AI scoring.
- **Map:** plain Leaflet (BSD-2) + OpenStreetMap, used directly in React with `useEffect` + `ref`. Do NOT install `react-leaflet` (Hippocratic licence).
- **Extra endpoints allowed** (frontend needs them): `GET /polling-units?q=`, `GET /alerts?lang=`. No others without writing in `QUESTIONS.md`.
- **Polling units:** search-as-you-type from DB, GPS nearest-first, seed 10–20 real units only. Never load all 176k.
- **WhatsApp share:** link only: `https://wa.me/?text=<encoded alert>`. No integration.

## 3. Stack (locked)
- Frontend: React + TypeScript + Vite + Tailwind + shadcn-admin shell (MIT). Mobile-first, big buttons, high contrast, screen-reader friendly. Hosted on Vercel.
- Backend (Ayo): FastAPI + Supabase (Postgres, Auth, Storage). Do not build passwords by hand.
- Hosting: free tiers only. No paid API, no paid key, no SMS.

## 4. Hard rules (enforced in code, not just UI)
1. Confirmer must differ from reporter. Reject with a clear error.
2. Alert only if status = confirmed AND notice check has run.
3. Alert button disabled in UI until confirmed.
4. Never show reporter name or phone to voters.
5. Notice Checker returns `matched` (title + source link) or `unverified`. Never invent a match.
6. Every status change writes a hash-chained `audit_log` row.
7. Photo SHA-256 computed on upload, stored, never changed.
8. Transcription is best-effort only. Never promise Pidgin transcription. Never block a report on it.
9. Do not build: Domain Watch, Risk Predictor, offline-first, Collation/EC8A maths, SMS, daily brief, INEC anything, one-person alert shortcut.

## 5. How the agent must work
- Work in small steps. Build one thing, test it, then the next.
- After EVERY step: show PROOF (command output, screenshot, or passing test), then STOP and wait for "next".
- Mock-first: frontend develops against `src/mocks/api.ts` that matches `openapi.yaml`. Swap to the real API only when told.
- Do not add features. Do not remove features. Do not refactor unrelated files.
- Keep a running `README.md`: how to run, env variable names (never real secrets), seed data.
- Never commit `.env` or secrets. Provide `.env.example` only.
- Licence hygiene: only MIT / Apache / BSD dependencies. Check before adding any new package.
- Commit small, with clear messages, one step per commit.

## 6. Definition of done
Signup/login works → voter creates report (with photo hash) → appears on map → second, different observer confirms (same user rejected) → notice check runs → alert appears on public `GET /alerts` in calm Pidgin with no reporter name → `/health` returns `{"ok": true}` → README + 2-minute recording.

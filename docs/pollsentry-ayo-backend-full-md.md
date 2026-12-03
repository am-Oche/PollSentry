# PollSentry — Backend Build File for Ayo (give this whole file to the AI)

## LOCKED CHANGE — 3 Dec 2026: Voter reports, Observer confirms (this replaces the old observer-reports flow)

- **Step 1 Report — VOTER.** A voter at the polling unit taps Report, picks their polling unit (see Polling Units below), pins the place on the map, writes what happened, and can add a photo / video / voice note. Voters are many, observers are few — voters are the eyes.
- **Step 2 Confirm — OBSERVER.** An observer nearby gets a pop-up / notification and taps "I confirm, this is true". The observer is the filter who stops fake reports. One voter alone can NEVER trigger an alert. The observer must confirm first.
- **Step 3 Alert — VOTERS.** Only after the observer confirms does the alert go out to all voters, in calm Pidgin, on the Alert screen.
- **WhatsApp Share (nice-to-have, small feature):** a Share button on the Alert screen. Tap Share → WhatsApp opens with the Pidgin alert already typed → send it to a group or contact. Same as sharing a post. Do not build a full WhatsApp integration — just a share link.
- **Who is NOT a user in this demo:** INEC officials, party agents, security / police, journalists. They are NOT given logins and do NOT confirm or alert. A party agent or a journalist who is also a voter can report as a voter, with a voter account — that is all. Do NOT build a "contact the police" button, an INEC login, or a party-agent role in this demo. Those are parked for later, if ever.

### Polling Units — how 176,623 units work without breaking the app

There are over 176,000 polling units in Nigeria. Do NOT load all of them at once — that would break the app. Do this instead:
- On login, ask the user: "What is your polling unit?" — a search box. Type 2–3 letters and it shows matching units (search-as-you-type, from the database).
- Use the phone's GPS to suggest the nearest polling units first, and put a pin on the map at that place automatically.
- The user can also drag the pin on the map to the exact place.
- For the DEMO, seed only a small demo list of polling units (10–20, with real names / codes / LGAs). The full 176,623-unit list is a big CSV from INEC — do not load it all for the demo, just make the search work so the full list can be added later.


**Who this is for:** Ayo — backend only. The frontend developer does the frontend only. Do not swap roles.
**What to do with this file:** Copy this WHOLE file and paste it into Claude Code, Antigravity, or any other AI, and say "Start Step 1". The AI will then build step by step, in order, and stop after each step to show you what it built. You do not need to write any other prompt. This file IS the prompt, and it IS the guide — both in one. Then follow the steps in order: Step 1 first, then Step 2, then Step 3. Do not skip ahead. Do not add features. If a step fails or is unclear, stop, write the problem in the pull request, and tell the frontend developer. Do not guess and build it anyway.

**How you will know it is really building everything (not just saying it):** Every step below ends with a PROOF. After each step, the AI must show you the proof — a working command, a screenshot, a link, or a test passing. At the very end, Step 12 is a full checklist. Nothing counts as "done" until its proof is shown. The final proof Ayo must send is: (1) repo link / PR, (2) live backend URL, (3) a 2-minute screen recording of signup → report → confirm by a second account → alert. If there is no recording, it is not done.

**About the RED repos in this file — read this, so you are not confused:** The red ones are NOT recommendations. They are a BANNED LIST. They are listed only so the AI does NOT pick them by mistake — because they have no licence, or the licence could not be verified, so using their code would be unsafe. Do NOT clone them. Do NOT install them. Do NOT copy their code. Only the GREEN ones are to clone / install. The yellow one (react-leaflet) is usable only with the condition written next to it.

---

## 0. CLONE vs INSTALL — read this first, because the frontend developer asked

These are two different things. Most people mix them up.

- **CLONE = download a copy of somebody else's code to your laptop.**
  Example: `git clone https://github.com/satnaing/shadcn-admin.git`
  After cloning, you HAVE the code on your machine. It does NOT run yet. Cloning alone does nothing.
  Cloning does NOT make it your code. It is still their code, with their name on it.

- **INSTALL = set up the things that code needs, so it can actually run.**
  Example: after cloning, you run `npm install` (for JavaScript) or `pip install supabase` (for Python).
  Install downloads the libraries / dependencies the code needs. Only after installing can you run it with `npm run dev` or `uvicorn main:app --reload`.

- **So the normal order is always: CLONE first, then INSTALL, then RUN.**
  Clone = get the code. Install = get its ingredients. Run = start it.

- **A SKILL file is different again.** A skill is a folder with a `SKILL.md` file in it. It is not code that runs — it is instructions for the AI, telling it how to do a job properly. You "install" a skill by copying its folder into the right place, for example `~/.claude/skills/` or your project's `.agents/skills/` folder. After that, the AI reads it automatically when the job matches.

**The rule for PollSentry:** Use other people's *parts* — libraries, templates, small tools. Write your own *product* — the Report, Confirm and Alert flow, how they connect. That is yours. Never clone a whole project that already does the whole thing and call it yours. Never clone Votex AI — it is a rival team in the same competition.

---

### Languages — Pidgin, Hausa, Yoruba, Igbo (and English)

- **Language switcher (in the app, top of the screen):** English / Pidgin / Hausa / Yoruba / Igbo. The user picks one, the whole app switches to it — buttons, Report form, Confirm screen, Alert screen.
- **Alert text in the user's language:** the Pidgin alert is the default, but the alert must also exist in Hausa, Yoruba and Igbo. Same fixed shape, same meaning, translated: what happened, where, what to do. Example in Pidgin: "Abeg, for [polling unit], dem say [problem]. No fear, no fight. Go vote, or wait for INEC official." The backend stores the alert in all 4 languages (or stores the Pidgin version + the translated versions), and GET /alerts returns the version in the language the voter picked.
- **Voice alert (spoken, in their indigenous language) — LOCKED 3 Dec 2026: HUMAN-RECORDED, not AI text-to-speech.** A small speaker button on the Alert screen plays a pre-recorded human voice reading the alert in the language the user picked (Pidgin / Hausa / Yoruba / Igbo). Do NOT use AI text-to-speech for Pidgin / Hausa / Yoruba / Igbo — it sounds wrong and voters will not trust it. The alert is always the same shape (what happened, where, what to do), so only ~5-6 templates need recording, once each, by a real person, in each language. The app just plays the right recording file. Perfect pronunciation, works with no internet, costs N0. English voice may use text-to-speech if wanted, because English TTS is reliable. The text alert always works, even if the voice does not.
- **Report voice note:** a voter can already record a voice note in any language they speak (Pidgin, Hausa, Yoruba, Igbo, English) — record + playback, no transcription promised.

### Observer Dashboard — grouping + simple danger level (LOCKED 3 Dec 2026)

David is right: the observer does MORE than just tap "I confirm". Add this simple version — do NOT build Votex's full AI correlation engine.

- **Observer can also report.** An observer account has the same Report button as a voter. If an observer sees a problem, they report it themselves, and a DIFFERENT observer confirms it. One person alone can never trigger an alert.
- **Grouping (simple counting, no AI):** the observer dashboard groups reports by problem type and by area. Example: "Vote buying — 12 reports across 8 polling units in Abuja". This is just counting rows in the database — GROUP BY problem_type, polling_unit / LGA. Do NOT build AI correlation, TF-IDF, or a machine-learning risk model.
- **Simple danger level (by count, not AI):** Low = 1 confirmed report, Medium = 2 confirmed reports, High = 3+ confirmed reports for the same problem in the same area. A plain rule, easy to explain to judges.
- **Result sheet photo (EC8A) as evidence — online only:** EC8A is the official INEC result sheet form for a polling unit. An observer can take a photo of it and attach it to a Report as evidence, exactly like any other photo. This is ONLINE only for the demo — do NOT build ResultTrail's offline encrypted sync. No offline storage, no human result-review queue.
- **Do NOT send anything to INEC.** Reports are shown on PollSentry's own observer dashboard only. INEC is NOT a user, NOT an admin, and does NOT receive reports live from PollSentry. Claiming to send reports to INEC live would be disqualifying.

## 1. WHAT THIS PROJECT IS — in one paragraph

Build PollSentry, ONE product, Track 4, for the AI4Elections Hackathon 2026 (Rise Networks, Nigeria). It helps election observers report a problem at a polling unit, get it confirmed by a second observer, and warn voters with a short, calm Pidgin alert. That is the whole product. It has exactly 3 steps:

1. **Report** — a VOTER reports a problem at a polling unit. A pin appears on a map.
2. **Confirm** — an OBSERVER confirms it. The observer is the filter — one voter alone can never trigger an alert. Inside Confirm there is one extra visible thing: Notice Checker. A photo hash runs quietly in the background.
3. **Alert** — voters see a short, calm Pidgin alert on screen. No SMS.

The map is the screen for steps 1 and 2. It is NOT a fourth step. Demo cost must be ₦0. Public repo + working demo due 13 Dec 2026. Demo Day 15–16 Dec 2026.

---

## 2. THE 11 PARTS OF A FULL PROJECT — so you know what exists

the frontend developer only knew frontend and backend. A full project has 11 parts. Ayo owns the backend-side parts. the frontend developer owns the frontend. Both of you need to know the list, so nothing is skipped.

1. **Frontend** — what you see and tap. Screens: Report, Map, Confirm, Alert. **the frontend developer.**
2. **Backend** — the brain behind the screens. Receives the report, checks the rules, saves it. **Ayo.**
3. **Database** — where everything is saved. Like a big notebook. Reports, users, confirmations, alerts, notices. Ours is Postgres on Supabase. **Ayo.**
4. **Authentication** — the gatekeeper. Checks "are you really who you say you are?" Login with email + password, and the JWT ticket it gives you after. Reporters log in, voters don't. **Ayo.**
5. **API** — the waiter between frontend and backend. Frontend says "save this report", the API carries the message and brings the answer back. Endpoints like POST /reports, GET /alerts. **Ayo.**
6. **Storage** — where the files live. Photos, videos, voice recordings. Not in the database — in separate buckets on Supabase. The database only keeps the link to the file. **Ayo.**
7. **Hosting / Deployment** — where the app lives on the internet so other people can open it. Frontend on Vercel (the frontend developer), backend + database on Supabase / Render free tier (Ayo). Without this, it only works on your laptop. **Ayo + the frontend developer.**
8. **Map** — Leaflet + OpenStreetMap. Map tiles and pins. Part of the frontend, but its own piece. **the frontend developer (Ayo: just return lat/lng in the API).**
9. **Testing** — checking it actually works. Can a second person confirm? Is the same person rejected? Does the alert only come after confirm? **Ayo + the frontend developer.**
10. **Documentation** — the README and guides. How to run it, what .env variables it needs, what the seed notices are. Without this, nobody else can run your code — including the judges. **Ayo + the frontend developer.**
11. **Submission package** — extra things the hackathon asks for, not the app itself: ≤3-minute demo video, problem statement, Model / System Card, Safety & Limitations. Due 13 Dec. **the frontend developer leads, Ayo supplies the backend README.**

---

## 3. THE SPLIT — who does what, and what happens if something is not finished

- **Ayo: the WHOLE backend.** All of it — API, database, auth, storage, audit log, Notice Checker logic, Pidgin alert logic, hosting the backend, README for the backend. Do not split the backend into smaller pieces for other people. One person, one backend, one pull request.
- **the frontend developer: the WHOLE frontend.** All 5 screens, the map, the voice record button, the language switcher, hosting the frontend on Vercel.
- **Adeoluwa: frontend / map help.** He helps the frontend developer with the map screen.
- **If Ayo cannot finish something:** do NOT hide it, do NOT guess, do NOT build a fake version. Write it in the pull request, tell the frontend developer plainly "I could not finish X because Y", and the frontend developer will decide what to do. Whatever is not finished is not finished — a working small product beats a broken big one.
- **the frontend developer has no light right now**, so he cannot test live with Ayo. Ayo must send: (1) repo link / PR, (2) live backend URL if deployed, (3) a 2-minute screen recording or screenshots of signup → report → confirm by a second account → alert.

---

## 4. STACK — locked, do not change it

- Backend: **FastAPI (Python) + PostgreSQL**
- Database + Auth + Storage: **Supabase free tier** (Supabase pauses after 1 week of inactivity — wake it before demo day)
- Auth: **Supabase Auth, email + password, JWT.** Do NOT build passwords by hand. Do NOT store plain passwords.
- Frontend (the frontend developer): React + TypeScript + Vite + Tailwind, shadcn-admin shell, Leaflet + OpenStreetMap
- Hosting: frontend on Vercel, backend + database on Supabase / Render free tier. **₦0 only. No paid API, no paid key, no SMS.**
- Docker is only the box that packs the backend so it runs the same everywhere. Make it run. Do not write an essay about Docker.

## 4A. THE ORDER — why authentication comes EARLY, not last

Authentication is Step 3, not the last step. Here is why, in plain words: almost everything else needs login to work. You cannot test "a second, different person confirms" if there is no login to tell two people apart. You cannot protect POST /reports if there is no JWT ticket to check. So the order is: skills → clone the base → **auth first** → database → reports → confirm → alert → voice/storage → audit → admin → deploy → test. If auth is left until last, everything built before it has to be rebuilt to add login. Do it early.

**Hosting, plain:** Vercel is for the FRONTEND only (the screens). The backend does NOT live on Vercel. The backend + database live on Supabase / Render free tier. The map is the FRONTEND developer's part, not Ayo's — Ayo only returns lat/lng in the API, the frontend draws the map.

---

## 5. REPOS AND SKILLS TO USE — checked on GitHub, 3 Dec 2026

Use these established repos instead of starting from scratch. Licence colours: 🟢 green = MIT / Apache / BSD, safe to use with attribution. 🟡 yellow = usable only with conditions, read the note. 🔴 red = do NOT use the code.

### 5A. Backend base — CLONE THIS FIRST

**AtticusZeller/fastapi_supabase_template — 🟢 MIT, 352 stars**
- URL: https://github.com/AtticusZeller/fastapi_supabase_template
- What it is: the only template found that does all three backend needs in one place — FastAPI + Supabase Auth + Postgres CRUD + file upload via Supabase Storage. Local Supabase runs in Docker via the Supabase CLI. Backend uses `uv`.
- Last update: Aug 2026 (exact commit date not shown on the page fetched — do not assume a day).
- Action: **CLONE, then INSTALL.**
```bash
git clone https://github.com/AtticusZeller/fastapi_supabase_template.git
cd fastapi_supabase_template/backend
uv sync --all-groups --dev
supabase start
bash scripts/update-env.sh
scripts/pre-start.sh
scripts/test.sh
```
- Caution: the repo root lists a committed `.env` file — check it for real secrets before use, and prefer a `.env.example` pattern.

**Second reference (do not use as the base, use it to learn from):**
**fastapi/full-stack-fastapi-template — 🟢 MIT, 46,402 stars, updated 1 Dec 2026**
- URL: https://github.com/fastapi/full-stack-fastapi-template
- What it is: the official template by FastAPI's creator. FastAPI + SQLModel + PostgreSQL, JWT auth, admin dashboard, Docker Compose, Playwright tests. Best-engineered base found — **but it does NOT use Supabase at all.** Its auth is its own JWT, its DB is its own Postgres container.
- Action: **CLONE to read and copy patterns from it (admin pages, tests, JWT structure).** To use it for PollSentry you would have to point its Postgres at Supabase and replace its JWT with Supabase Auth — that is real work, which is why Atticus (5A above) is the first choice.
```bash
git clone https://github.com/fastapi/full-stack-fastapi-template.git
docker compose up --build
```

**🔴 DO NOT USE — namanbarkiya/niya-fastapi-template — NO LICENCE, 4 stars, 5 commits**
- URL: https://github.com/namanbarkiya/niya-fastapi-template
- Blog posts call it "production-ready", but it has no licence file at all. Do not clone it as a base.

### 5B. Supabase client + Auth — INSTALL THIS

**supabase/supabase-py — 🟢 MIT, 2,642 stars — official Python client**
- URL: https://github.com/supabase/supabase-py
- What it is: `supabase.auth.sign_up({ email, password })`, `sign_in_with_password(...)`, `supabase.table(...)` for Postgres, `supabase.storage.from_(bucket).upload(...)` for files. In FastAPI, validate the bearer token on protected routes with `supabase.auth.get_user(token)`.
- Action: **INSTALL (pip).**
```bash
pip install supabase
```
```python
from supabase import create_client
supabase = create_client(os.getenv("SUPABASE_URL"), os.getenv("SUPABASE_KEY"))
```
- Pair it with the Atticus template (5A) for a complete working example.

**🔴 READ ONLY — QueryPlanner/FastAPI-Supabase-Auth-Template — licence weak, 1 star, 1 commit**
- URL: https://github.com/QueryPlanner/FastAPI-Supabase-Auth-Template
- README says MIT, but there is no LICENSE file. Read it to understand the flow (signup / login / logout / me / protected), do NOT use it as a base. Its React example stores the token in `localStorage` — prefer the Supabase session / an httpOnly cookie instead.

### 5C. File upload + SHA-256 hash — CLONE FOR THE PATTERN, USE PYTHON'S OWN HASH

**keithataylor/fastapi-rag-agent-backend — 🟢 MIT, 0 stars**
- URL: https://github.com/keithataylor/fastapi-rag-agent-backend
- What it is: `POST /documents/upload` → validate → **content SHA-256 hash** → store in PostgreSQL → duplicate detection (same file twice is skipped). That hash-then-store order is exactly what PollSentry needs for photos.
- Limit: it only accepts `.txt` / `text/plain`, 1 MB limit. Adapt it: allow image / video MIME types, raise the size limit, store `sha256` + storage path in Postgres.
- Action: **CLONE to copy the pattern, do not use it as-is.**
```bash
git clone https://github.com/keithataylor/fastapi-rag-agent-backend.git
cd fastapi-rag-agent-backend
python -m pip install -e ".[dev]"
docker compose up -d db
python -m alembic upgrade head
python -m uvicorn app.main:app --reload
```

**The SHA-256 itself needs no package:** Python's own `hashlib` is enough. Read the uploaded file in chunks, `hashlib.sha256(chunk).hexdigest()`, store that hash in Postgres next to the Supabase Storage path, and re-hash on Confirm to compare. Use the Atticus template's Supabase Storage upload for the real file path, and this repo's hash-before-store pattern for the logic.

**Tiny starter (optional): IonxSolutions/tutorial-file-uploads-fastapi — 🟢 MIT, 1 star**
- URL: https://github.com/IonxSolutions/tutorial-file-uploads-fastapi
- `UploadFile` / `File(...)` in `main.py`, `pip install fastapi uvicorn python-multipart`, test with `curl -F "file=@testfile.png" http://127.0.0.1:8000/upload/`.

### 5D. Voice — the backend part is simple (the record button is the frontend developer's frontend part)

The backend only needs to do two things: (1) accept an audio file upload on POST /reports (`voice_url`), store it in the voice bucket, return a playback URL; (2) never block a report if transcription fails. Transcription is best-effort only. Never promise Pidgin transcription.

For the frontend developer's frontend, the ready-made component found is:
**AbreezaSaleem/react-voice-recorder-player — 🟢 MIT, 39 stars — INSTALL (npm)**
- URL: https://github.com/AbreezaSaleem/react-voice-recorder-player
- Last pushed 23 Apr 2024 — inactive since then, test it first. Test record + playback on real Android Chrome and iOS Safari phones before committing. If it misbehaves, fall back to a ~30-line native MediaRecorder hook with no package at all (`navigator.mediaDevices.getUserMedia({ audio: true })` → `new MediaRecorder(stream)` → collect chunks → `new Blob(chunks)` → upload with FormData).
```bash
npm install react-voice-recorder-player --save
```
**🔴 DO NOT INSTALL — samhirtarif/react-audio-recorder — licence not verified, 260 stars.** Read it only as a reference for hook design. Do not copy or install its code until a licence is confirmed.

### 5E. Hash-chained audit log — INSTALL THIS

**bh-healthcare/bh-fastapi-audit — 🟢 Apache-2.0, 8 stars — INSTALL (pip)**
- URL: https://github.com/bh-healthcare/bh-fastapi-audit
- What it is: FastAPI middleware that emits one audit event per request. With `enable_integrity=True` it gives tamper-evident audit trails via **SHA-256 chain hashing**, a verifier CLI (`bh-audit verify`), and a Postgres sink. It logs IDs and hashes, never file contents — exactly right for PollSentry evidence.
- Action: **INSTALL (pip).** Verify the version on install — README says v1.1.1, a PyPI snippet said v0.4.0.
```bash
pip install bh-fastapi-audit
```
```python
from bh_fastapi_audit import AuditMiddleware, AuditConfig, MemorySink
app = FastAPI()
app.add_middleware(AuditMiddleware, sink=MemorySink(),
    config=AuditConfig(service_name="pollsentry", service_environment="dev", enable_integrity=True))
```
- Map PollSentry events onto it: `REPORT_CREATED`, `REPORT_CONFIRMED`, `ALERT_SENT`, `EVIDENCE_EXPORTED`. Keep photo / voice bytes out of the log — log only IDs + SHA-256 hashes.

**Design to copy (idea only, NOT the code): KrishivSharma45/Splitsmart — 🔴 NO LICENCE, 1 star — do NOT copy its code.**
- URL: https://github.com/KrishivSharma45/Splitsmart
- Why it matters: it has the exact audit formula PollSentry needs: `current_hash = SHA256(type + actor + entity + timestamp + data + previous_hash)`, first entry `previous_hash = GENESIS`. Verification walks the chain from genesis, recomputes every hash, and reports `VALID` or `COMPROMISED` naming the exact record. It also has a tamper test that mutates a row and asserts the break is caught.
- Action: **copy the FORMULA and the page design (Security Center + Audit Ledger + Verify button) in your own code.** Implement the chain with bh-fastapi-audit above, or with a small Postgres table: `event_type, actor_id, entity, event_data, timestamp, previous_hash, current_hash`, append-only, no update / delete route.

**audittrail (PyPI) — use only with caution.** PyPI v1.0.1, 20 Oct 2025, MIT — but its GitHub URL returned 404 on 3 Dec 2026, so the source cannot be verified. Prefer bh-fastapi-audit above.

### 5F. Skills for the AI — INSTALL THESE FIRST, BEFORE BUILDING

A skill is a folder with a `SKILL.md` file. It teaches the AI how to do the job. Install these two before Ayo's AI starts building.

**1. supabase/agent-skills — 🟢 MIT, 3,183 stars — official Supabase skill**
- URL: https://github.com/supabase/agent-skills
- What it covers: Database, Auth, Edge Functions, Realtime, Storage, Vectors, Cron, Queues; auth / JWT / session troubleshooting; CLI / MCP; migrations; RLS; security audits. Plus a second skill `supabase-postgres-best-practices` (Postgres performance + RLS).
- Action: **INSTALL with the skills CLI.**
```bash
npx skills add supabase/agent-skills
npx skills add supabase/agent-skills --skill supabase
npx skills add supabase/agent-skills --skill supabase-postgres-best-practices
```
- Or as a Claude Code plugin: `claude plugin marketplace add supabase/agent-skills` then `claude plugin install supabase@supabase-agent-skills`

**2. Official FastAPI skill, inside fastapi/fastapi — 🟢 MIT, 105,048 stars**
- Skill file: https://github.com/fastapi/fastapi/blob/HEAD/fastapi/.agents/skills/fastapi/SKILL.md
- What it covers: FastAPI best practices, Pydantic models, dependencies, streaming, serving frontend apps. Eight reference files alongside it.
- Action: **INSTALL by copying the folder (verified path).**
```bash
git clone --depth 1 https://github.com/fastapi/fastapi.git
mkdir -p ~/.claude/skills
cp -r fastapi/fastapi/.agents/skills/fastapi ~/.claude/skills/
# project-local instead: cp -r fastapi/fastapi/.agents/skills/fastapi .claude/skills/
```
- Or: `npx skills add fastapi/fastapi --skill fastapi -a claude-code -y` (reported by secondary sources, not live-tested — the manual copy above is verified).
- **Antigravity note:** both skills use the open Agent Skills (`SKILL.md`) format. For Antigravity, copy the same folder into the project's `.agents/skills/` directory.

### 5G. Frontend repos — for DAVID, not Ayo (listed here so Ayo knows what the frontend developer is using)

**satnaing/shadcn-admin — 🟢 MIT, 17.1k stars, last commit 29 Nov 2026 — CLONE to copy the shell**
- URL: https://github.com/satnaing/shadcn-admin
- Warning from its own README: "This is not a starter project (template) though." It is a UI reference — sidebar, tables, pages. No backend, no business logic. Clone it to copy the shell into PollSentry; do not expect a working app out of the box.
```bash
git clone https://github.com/satnaing/shadcn-admin.git
cd shadcn-admin
pnpm install
pnpm run dev
```

**shadcndashboard/shadcndashboard — 🟢 MIT, 545 stars — CLONE, true starter**
- URL: https://github.com/shadcndashboard/shadcndashboard
- Runnable starter with login / register / forgot-password / OTP / 2FA pages, forms, data tables, file dropzone, dark mode. Condition: free / MIT, but paste `<a href="https://shadcndashboard.dev/">Shadcn Dashboard</a>` in the app footer as attribution.
```bash
git clone https://github.com/shadcndashboard/shadcndashboard.git
cd shadcndashboard
npm install
npm run dev
```

**Map — IMPORTANT CORRECTION, read this:**
- **react-leaflet is NOT MIT.** Since v3 it is Hippocratic License (v5 = Hippocratic-2.1, 5,607 stars). v4 is "no longer actively maintained, see v5.x". It is YELLOW — usable, but do not label it MIT anywhere, and get a quick licence check before shipping.
- **Green alternative: Leaflet itself — 🟢 BSD-2-Clause, 46,006 stars, updated Nov 2026.** URL: https://github.com/Leaflet/Leaflet — `npm install leaflet`, use it directly in React with `useEffect` + `ref` if the team skips react-leaflet.
- If the team accepts Hippocratic-2.1: `npm install react-leaflet leaflet` + `npm install -D @types/leaflet`, use v5, not v4.

### 5H. What was NOT found — build these yourself, on top of the templates above

No repo was found that does PollSentry-specific features out of the box: Pidgin alert text, Notice Checker, evidence-pack export. Build those on the Atticus template (storage / auth), bh-fastapi-audit + the SplitSmart formula (audit trail), and the full-stack template (admin / export pages). Do not go looking for a repo that does the whole PollSentry product — that is the product you are building.

---

## 6. DATABASE — tables to create (Supabase Postgres)

1. `users` — id, email, password_hash (via Supabase Auth), role: reporter / admin, created_at
2. `reports` — id, reporter_id, polling_unit_name, polling_unit_code, latitude, longitude, what_happened (text), category, severity, photo_url, video_url, voice_url, photo_sha256, status: reported / confirmed / alerted, created_at
3. `confirmations` — id, report_id, confirmer_id (must be DIFFERENT from reporter_id), note, created_at
4. `notices` — id, title, body_text, source_url, issued_at — the real INEC notices Notice Checker compares against. Seed with 5–10 real ones, with source links.
5. `notice_checks` — id, report_id, notice_id or null, result: matched / unverified, checked_at
6. `alerts` — id, report_id, pidgin_text, created_at — created only after step 2 is complete.
7. `audit_log` — id, report_id, actor_id, action, previous_hash, hash — hash-chained.
8. `polling_units` — id, name, code, lga, state, latitude, longitude — seeded demo list for the Report screen search.
9. `report_media` — id, report_id, file_type: photo / video / voice, file_url, sha256, created_at

Storage: 3 private Supabase storage buckets — photos, videos, voice. Voters never get a direct link to the original file, only playback / view through the app. Do NOT use Render Free Postgres.

---

## 7. ENDPOINTS — exactly these, no extra ones unless the frontend needs them

- `POST /auth/signup`, `POST /auth/login` — via Supabase Auth, return JWT. Do NOT store plain passwords.
- `POST /reports` — logged-in reporter only. Body: polling_unit_name, polling_unit_code, latitude, longitude, what_happened, category, photo / video / voice file. Server must: save the files, compute SHA-256 of the photo, store it, set status = reported, return report id + pin data.
- `GET /reports` — list reports for the map. `GET /reports/{id}` — one report with its confirmations and notice check.
- `POST /reports/{id}/confirm` — a DIFFERENT logged-in reporter. Reject with an error if confirmer_id == reporter_id. On success, status = confirmed.
- `POST /reports/{id}/notice-check` — compare the report's screenshot / text against the notices table. Return matched (with notice title + source link) or unverified. Store the result. Never invent a match.
- `POST /reports/{id}/alert` — ONLY if status == confirmed AND the notice check has run. Create the alert with a short, calm Pidgin message. Set status = alerted. Return the alert text.
- `GET /alerts` — public, no login needed. List of alert texts for voters.
- `GET /health` — returns `{"ok": true}`.

Rules the backend MUST enforce in code, not just in the UI:
- Confirm must be a different user from the reporter. Enforce it in the endpoint.
- Alert only after confirm. Enforce it in the endpoint.
- Photo hash: compute SHA-256 on upload, store it, never change it. If a photo is re-uploaded, it gets a new hash and a new audit row.
- Every status change writes one row to audit_log, hash-chained.
- Notice Checker must say "Unverified" when there is no match — never invent a match.

---

## 8. THE OTHER BACKEND PARTS — voice, Notice Checker, photo hash, Pidgin alert

- **Voice:** Accept an audio file upload on POST /reports (voice_url). Store it, return a playback URL. Demo requirement is record + playback. Transcription: try it only if it is free and easy; if it fails, the report still works. Never block a report on transcription.
- **Notice Checker (inside Confirm, the ONE visible extra):** A screenshot of an "INEC notice" is compared against the hand-checked real notices in the notices table. If it matches one, show matched + title + source link. If it does not match, show "Unverified". Never invent a match.
- **Photo hash (background, invisible):** SHA-256 is a fingerprint code for the photo, computed in the background when the photo is uploaded, so the photo cannot be edited later without the fingerprint changing. It is NOT a new photo feature, NOT a new screen, NOT a new step. The user never sees it. It is already in Layer 1 — keep it.
- **Pidgin Alert:** Short, calm, fixed shape: what happened, where, what to do. Example shape: "Abeg, for [polling unit], dem say [problem]. No fear, no fight. Go vote, or wait for INEC official." Do NOT invent a different shape. Only after confirmation. No SMS.
- **Evidence pack (admin only):** Export one report as a file: report text + photo hash + confirmations + notice check result + audit log rows.
- **Admin dashboard:** All reports, filter by status / severity / LGA. Admin is ONLY the PollSentry team. INEC is NOT the admin.

---

## 9. WHAT NOT TO BUILD — and why, in plain words

Do NOT build any of these. They are parked, not forgotten. Building them will slow the demo and confuse the judges.

- **Live Domain Watch** — watching the internet live for fake INEC websites. Dropped: no public INEC list to compare against, needs a server running all day, cannot be done well in 11 days for ₦0.
- **Risk Predictor** — a score guessing how risky a polling unit is. Dropped: no real past data, a made-up score would be guessing.
- **Offline-first** — app working with no internet, syncing later. Dropped: doubles the work, no time.
- **Collation Watch / EC8A maths** — watching vote counting and result sheets. Dropped: a whole second product.
- **SMS fallback** — alerts by text message. Dropped: costs real money per message.
- **7am Daily Brief** — a morning summary. Dropped: not one of the 3 steps.
- **INEC login / partnership / live access** — does not exist. Do not build it, do not claim it. Claiming it could get the team disqualified.
- **Votex AI code** — Votex is a rival team in the same competition, Track 4. Do NOT copy, fork, or paste any file from Votex AI. Borrow ideas only (photo hash, audit log, login + roles) and write all fresh code.
- **One-person alert** — one reporter alone can NEVER trigger an alert. Do NOT add a shortcut.

If it is not Report, Confirm, or Alert — do not build it. If you are not sure, ask in the pull request instead of building it.

---

## 10. STEPS — do them in this order. Do not skip ahead.

**Step 1 — Install the skills (30 minutes, do this first).**
Install the Supabase skill and the FastAPI skill from Section 5F. Copy the skill folders into `~/.claude/skills/` or the project's `.agents/skills/` folder. Test that the AI can see them by asking it to list its skills.
**PROOF: the AI lists both skills by name.**

**Step 2 — Clone the backend base.**
Clone the Atticus template (Section 5A). Run `uv sync`, `supabase start`, `scripts/pre-start.sh`, `scripts/test.sh`. Stop here until `GET /health` (or the template's own health check) returns ok. If it does not run, fix that first — do not build features on a broken base.
**PROOF: /health returns {"ok": true} on screen.**

**Step 3 — Auth works.**
Signup / login with Supabase Auth, JWT protects the routes. Test with two different accounts. One account must NOT be able to do the other account's job without logging in as that account.

**Step 4 — Database tables.**
Create the 9 tables in Section 6 on Supabase. Seed the `notices` table with 5–10 real INEC notices with source links, and the `polling_units` table with a demo list.
**PROOF: a screenshot of the 9 tables in Supabase.**

**Step 5 — Reports.**
Build POST /reports and GET /reports. Upload a photo, check the SHA-256 hash is stored, check the report appears on GET /reports with its pin data (lat/lng).
**PROOF: the report JSON, with its photo hash, shown on screen.**

**Step 6 — Confirm + Notice Checker.**
Build POST /confirm (different user only — same user is rejected) and POST /notice-check (matched with source link, or unverified — never invented).
**PROOF: a second user confirms OK, and the same user gets an error — show both.**

**Step 7 — Alert.**
Build POST /alert (only after confirm + notice check) and GET /alerts (public, no login). Check the Pidgin text shape, and check the reporter's name is hidden from voters.
**PROOF: GET /alerts works with no login, and shows the Pidgin alert with no reporter name.**

**Step 8 — Voice + storage buckets.**
Accept voice upload on POST /reports, store it in the voice bucket, return a playback URL. Create the 3 private buckets: photos, videos, voice.
**PROOF: a voice file plays back from the returned URL.**

**Step 9 — Audit log.**
Install bh-fastapi-audit (Section 5E), enable integrity, map the events REPORT_CREATED / REPORT_CONFIRMED / ALERT_SENT / EVIDENCE_EXPORTED. Test the verify command. Test that changing one row breaks the chain and is caught.
**PROOF: the verify command says VALID, then says COMPROMISED after a test change.**

**Step 10 — Admin + evidence pack.**
Admin dashboard data (all reports, filters) and evidence-pack export for one report.
**PROOF: one exported evidence-pack file, opened on screen.**

**Step 11 — Deploy + handover.**
Deploy the backend on the free tier. Write the README: how to run it, the .env variables needed, the seed notices used. Send the frontend developer: repo link / PR, live backend URL, and a 2-minute screen recording or screenshots of signup → report → confirm by a second account → alert.

**Step 12 — Test everything, one by one.**
- [ ] FastAPI runs locally with `uvicorn`, and in Docker
- [ ] Postgres tables exist on Supabase free tier
- [ ] Signup / login works, JWT protects POST /reports and /confirm
- [ ] A report can be created, appears on GET /reports, photo hash is stored
- [ ] Voice record + playback works
- [ ] A second, different user can confirm it; the same user is rejected
- [ ] Notice check returns matched (with source link) or unverified — never invented
- [ ] Alert is created only after confirm, in calm Pidgin, and appears on GET /alerts with no login
- [ ] Reporter name is hidden from voters
- [ ] /health returns ok
- [ ] One pull request, with a short README

---

## 11. HOW TO WORK

- Work in small steps. Build one endpoint, test it, then the next. Do not build everything at once and then test.
- Every endpoint must return a clear error when its rule is broken (same user confirming, alert before confirm, no match in Notice Checker).
- Write the README as you go, not at the end.
- If a step needs a decision, write it in the pull request. Do not wait on chat, and do not guess.
- Cost: ₦0. Free tiers only — GitHub public repo, Vercel frontend, Supabase free database, Leaflet + OpenStreetMap. No paid API, no paid key, no SMS.
- Deadline: public repo + working demo by 13 Dec 2026. Demo Day 15–16 Dec 2026.

*Sources checked on GitHub, 3 Dec 2026: shadcn-admin, shadcndashboard, react-leaflet, Leaflet, Atticus fastapi_supabase_template, full-stack-fastapi-template, keithataylor fastapi-rag-agent-backend, IonxSolutions tutorial-file-uploads-fastapi, react-voice-recorder-player, supabase-py, bh-fastapi-audit, supabase/agent-skills, fastapi skill. Full research report with stars, licences and exact commands is in the research notes. Nothing here was cloned, installed or executed — first commands are from each repo's own README. Ayo should run them and confirm they still work on his machine.*

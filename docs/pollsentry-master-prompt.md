# PollSentry — Master Prompt for Claude Code / Any AI Builder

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

Copy everything below the line and paste it into Claude Code, Antigravity, or any other AI. Do not add features. Do not remove features. Ask in the pull request if anything is unclear — do not guess and build it anyway.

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

## 2. WHO DOES WHAT

- **David (Team Lead)** — frontend, main backend oversight, checker, Threat Map, demo.
- **Ayo (backend)** — backend only, in `services/verify-engine/`, one pull request, built in his own IDE.
- **Adeoluwa (frontend / map)** — frontend and the real map.

Build in layers. Layer 1 (already done, local HTML only) had: incident report, second-person verification, evidence locker with SHA-256, Domain Watch samples, Notice Checker samples, Anti-Panic banner. Layer 2 (this prompt) is: real backend + real database + real map + login + voice record + Notice Checker + Pidgin Alert. Do not rebuild Layer 1. Build on top of it.

## 3. FRONTEND — what to build

Tech: React + TypeScript + Vite + Tailwind. Shell: shadcn-admin (MIT) as the dashboard shell. Map: mapcn (MIT) + Leaflet with free OpenStreetMap tiles. Use react-leaflet v4 (MIT — v5 is NOT MIT, do not use v5). Mobile-first. Language switcher: English / Pidgin. Accessibility: big buttons, high contrast, works with a screen reader.

Screens — exactly 5, no more:
- **Screen 0 — Landing / Hero page.** What PollSentry is, in one sentence. One big button: "Report a problem". Login button for observers. Voters see alerts without logging in.
- **Screen 1 — Report.** Big button. Fields: (1) pick a problem type — vote buying, violence / intimidation, missing materials, late start, fake INEC notice, other; (2) severity — Low / Medium / High / Critical; (3) polling unit — search a seeded demo list of polling units; (4) "what happened" — free text, with automatic time and place filled in; (5) photo / video attach; (6) voice tap-to-record — tap mic, talk, playback before sending (record + playback first, transcription is best-effort only, NEVER promise Pidgin transcription); (7) draggable pin on the map to set the exact place.
- **Screen 2 — Map.** Pins for every report, coloured by status and severity. Status colours: grey = Unverified / reported, yellow = Confirmed, green = Alert sent. Click a pin to see the report.
- **Screen 3 — Confirm.** List of reports waiting for confirmation. A second, different observer taps "I confirm". Show the photo, the voice playback, and the Notice Checker result here. Visible status must change: Unverified → Confirmed → Alert sent.
- **Screen 4 — Alert.** List of alerts, filterable by LGA and polling unit. Each alert is a short, calm Pidgin message with a fixed shape: what happened, where, what to do. Example shape: "Abeg, for [polling unit], dem say [problem]. No fear, no fight. Go vote, or wait for INEC official." Do NOT invent a different shape. Hide the reporter's name from voters.
- **Admin dashboard (inside the same app, admin login only).** All reports, filter by status / severity / LGA, export an evidence pack (report + photo hash + confirmations + notice check) as a file.

Rules for the frontend:
- One reporter alone can NEVER trigger an alert in the UI. The Alert button stays disabled until a second person has confirmed.
- Never show a reporter's name or phone number to voters.
- Every screen must work on a phone first. Desktop second.

## 4. BACKEND — what to build

Tech: FastAPI (Python) + PostgreSQL. Hosting free tier: backend + database on Supabase or Render free tier, frontend on Vercel. Docker is only the box that packs the backend so it runs the same everywhere — make it run, do not write an essay about Docker.

Endpoints — exactly these, no extra ones unless the frontend above needs them:
- `POST /auth/signup`, `POST /auth/login` — via Supabase Auth, return JWT. Do NOT store plain passwords. Do NOT build passwords by hand.
- `POST /reports` — logged-in reporter only. Body: polling_unit_name, polling_unit_code, latitude, longitude, what_happened, category, photo / video / voice file. Server must: save the files, compute SHA-256 of the photo, store it, set status = reported, return the report id + pin data.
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
- Every status change writes one row to audit_log, hash-chained (each row's hash includes the previous row's hash, so edits are visible).
- Notice Checker must say "Unverified" when there is no match — never invent a match.

## 5. DATABASE — tables to create

Use Supabase free tier (Postgres). Free tier pauses after 1 week of inactivity — wake it before demo day. Do NOT use Render Free Postgres.

1. `users` — id, email, password_hash (via Supabase Auth), role: reporter / admin, created_at
2. `reports` — id, reporter_id, polling_unit_name, polling_unit_code, latitude, longitude, what_happened (text), category, severity, photo_url, video_url, voice_url, photo_sha256, status: reported / confirmed / alerted, created_at
3. `confirmations` — id, report_id, confirmer_id (must be DIFFERENT from reporter_id), note, created_at
4. `notices` — id, title, body_text, source_url, issued_at — the real INEC notices Notice Checker compares against. Seed with 5–10 real ones, with source links.
5. `notice_checks` — id, report_id, notice_id or null, result: matched / unverified, checked_at
6. `alerts` — id, report_id, pidgin_text, created_at — created only after step 2 is complete.
7. `audit_log` — id, report_id, actor_id, action, previous_hash, hash — hash-chained.
8. `polling_units` — id, name, code, lga, state, latitude, longitude — seeded demo list for the Report screen search.
9. `report_media` — id, report_id, file_type: photo / video / voice, file_url, sha256, created_at

Storage: 3 private Supabase storage buckets — photos, videos, voice. Voters never get a direct link to the original file, only the playback / view through the app.

## 6. AUTHENTICATION — how login works

- Reporters log in with email + password through Supabase Auth + JWT.
- There are two roles: reporter and admin. Admin is ONLY the PollSentry team viewing the dashboard in the demo.
- Voters do NOT log in. They only see alerts.
- INEC is NOT the admin. INEC cannot see this live. There is no INEC login, no INEC live access, no INEC partnership, no live INEC API — there is no public INEC registry or API at all. Do NOT build anything that talks to INEC, and do NOT write in the code or README that INEC uses this. Claiming that could get the team disqualified.
- Ayo does not build passwords himself. Use Supabase Auth.

## 7. THE OTHER PARTS — voice, Notice Checker, map, Pidgin alert

- **Voice (tap-to-record, inside Report):** Accept an audio file upload on POST /reports (voice_url). Store it, return a playback URL. Demo requirement is record + playback. Transcription: try it only if it is free and easy; if it fails, the report still works. Never block a report on transcription. Never promise Pidgin transcription.
- **Notice Checker (inside Confirm, the ONE visible extra):** A screenshot of an "INEC notice" is compared against the hand-checked real notices in the notices table. If it matches one, show matched + title + source link. If it does not match, show "Unverified". Never invent a match.
- **Photo hash (background, invisible):** SHA-256 is a fingerprint code for the photo, computed in the background when the photo is uploaded, so the photo cannot be edited later without the fingerprint changing. It is NOT a new photo feature, NOT a new screen, NOT a new step. The user never sees it. It is already in Layer 1 — keep it.
- **Map (frontend, Leaflet + OpenStreetMap):** Free tiles. Pins coloured by status / severity. Draggable pin on the Report screen. No paid map API.
- **Pidgin Alert (Screen 4):** Short, calm, fixed shape (see Section 3). Only after confirmation. No SMS — SMS costs money and the demo budget is ₦0.
- **Evidence pack (admin only):** Export one report as a file: report text + photo hash + confirmations + notice check result + audit log rows.

## 8. WHAT NOT TO BUILD — and why, in plain words

Do NOT build any of these. They are parked, not forgotten. Building them will slow the demo and confuse the judges.

- **Live Domain Watch** — watching the internet live for fake INEC websites. Dropped: no public INEC list to compare against, needs a server running all day, cannot be done well in 11 days for ₦0.
- **Risk Predictor** — a score guessing how risky a polling unit is. Dropped: no real past data, a made-up score would be guessing.
- **Offline-first** — app working with no internet, syncing later. Dropped: doubles the work, no time.
- **Collation Watch / EC8A maths** — watching vote counting and result sheets. Dropped: a whole second product.
- **SMS fallback** — alerts by text message. Dropped: costs real money per message.
- **7am Daily Brief** — a morning summary. Dropped: not one of the 3 steps.
- **INEC login / partnership / live access** — does not exist. Do not build it, do not claim it.
- **Votex AI code** — Votex is a rival team in the same competition, Track 4. Do NOT copy, fork, or paste any file from Votex AI. Borrow ideas only (photo hash, audit log, login + roles) and write all fresh code. Copying a rival could get the team disqualified.
- **One-person alert** — one reporter alone can NEVER trigger an alert. Do NOT add a shortcut.

If it is not Report, Confirm, or Alert — do not build it. If you are not sure, ask in the pull request instead of building it.

## 9. WHAT "DONE" LOOKS LIKE

- [ ] FastAPI app runs locally with `uvicorn`, and in Docker
- [ ] Postgres tables above exist on Supabase free tier
- [ ] Signup / login works, JWT protects POST /reports and /confirm
- [ ] A report can be created, appears on GET /reports and on the map, photo hash is stored
- [ ] Voice record + playback works on the Report screen
- [ ] A second, different user can confirm it; the same user is rejected
- [ ] Notice check returns matched (with source link) or unverified — never invented
- [ ] Alert is created only after confirm, in calm Pidgin, and appears on GET /alerts with no login
- [ ] Reporter name is hidden from voters
- [ ] /health returns ok
- [ ] One pull request, with a short README: how to run it, the .env variables needed, and the seed notices used
- [ ] Handover: repo link / PR, live backend URL if deployed, and a 2-minute screen recording or screenshots of: signup → report → confirm by a second account → alert

## 10. HOW TO WORK

- Work in small steps. Build one endpoint, test it, then the next. Do not build everything at once and then test.
- Every endpoint must return a clear error when its rule is broken (same user confirming, alert before confirm, no match in Notice Checker).
- Write the README as you go, not at the end.
- If a step needs a decision, write it in the pull request. Do not wait on chat, and do not guess.
- Cost: ₦0. Free tiers only — GitHub public repo, Vercel frontend, Supabase free database, Leaflet + OpenStreetMap. No paid API, no paid key, no SMS.

# QUESTIONS.md — Spec Contradictions & Open Questions

Found while comparing `AGENTS.md`, `docs/pollsentry-master-prompt.md`, and `docs/pollsentry-ayo-backend-full-md.md` during Step 1 (`openapi.yaml` + `src/mocks/api.ts`). Per `AGENTS.md` §0, nothing was guessed beyond the safest non-feature-adding contract.

## 1. UI Language Switcher Scope (`AGENTS.md` vs Docs)
- **`AGENTS.md` §2:** "UI languages: English + Pidgin switcher. Alert text is stored in Pidgin (default), Hausa, Yoruba, Igbo; `GET /alerts?lang=` returns the chosen one."
- **Both docs (`LOCKED CHANGE — 3 Dec 2026` → `Languages`):** "Language switcher (in the app, top of the screen): English / Pidgin / Hausa / Yoruba / Igbo. The user picks one, the whole app switches to it — buttons, Report form, Confirm screen, Alert screen."
- **Question:** Should the full app UI (buttons, Report form, Confirm screen) translate into only English + Pidgin (`en`, `pcm`) while `GET /alerts?lang=` supports `pcm`, `ha`, `yo`, `ig`, `en`, OR should the entire UI also be translated into Hausa, Yoruba, and Igbo? Also confirm exact `lang` query values (`pcm`, `ha`, `yo`, `ig`, `en`).

## 2. Missing `severity` Field in Backend Doc Section 7
- **`docs/pollsentry-master-prompt.md` §3 (Screen 1 & Screen 2) and `docs/pollsentry-ayo-backend-full-md.md` §6 (`reports` table):** Require `severity` (`low`, `medium`, `high`, `critical`) and colour map pins by status + severity.
- **`docs/pollsentry-ayo-backend-full-md.md` §7 (`POST /reports`):** Lists `polling_unit_name, polling_unit_code, latitude, longitude, what_happened, category, photo / video / voice file` and omits `severity`.
- **Question:** Confirm `POST /reports` accepts `severity` (`low | medium | high | critical`) and `category` enum slugs (`vote_buying`, `violence_intimidation`, `missing_materials`, `late_start`, `fake_inec_notice`, `other`).

## 3. Role Assignment on `POST /auth/signup`
- **`AGENTS.md` §2:** Roles are `voter`, `observer`, `admin`. Only an `observer` can confirm (and never their own report); `admin` is PollSentry team only.
- **Question:** On `POST /auth/signup`, should anyone be allowed to choose `role: "observer"` for the hackathon demo, or should `POST /auth/signup` default/lock to `voter` while `observer` and `admin` accounts are pre-seeded / promoted by an admin? (If anyone can sign up as `observer`, a user could register two accounts or bypass the observer filter.)

## 4. Permissions for `POST /reports/{id}/notice-check` and `POST /reports/{id}/alert`
- **`AGENTS.md` §2:** Explicitly specifies that voters and observers can create reports, and only an observer can confirm.
- **Question:**
  1. Who is permitted to call `POST /reports/{id}/notice-check` and `POST /reports/{id}/alert`? (`observer` only, or `observer` + `admin`? Can a `voter` trigger `notice-check`?)
  2. Can `POST /reports/{id}/alert` succeed when `notice_check.result` is `"unverified"` (for example, a real vote-buying or late-start report that has no matching INEC notice), as long as `status === "confirmed"` and the notice check has been run (`AGENTS.md` §4 Rule 2)?

## 5. Notice Checker "No Match" Behaviour (`200 unverified` vs HTTP Error)
- **`AGENTS.md` §4 Rule 5 & Backend Doc §7:** "`POST /reports/{id}/notice-check` ... Return matched (with notice title + source link) or unverified."
- **Backend Doc §11 & Master Prompt §10:** "Every endpoint must return a clear error when its rule is broken (same user confirming, alert before confirm, no match in Notice Checker)."
- **Question:** Confirm that "no match in Notice Checker" returns HTTP `200` with `result: "unverified"` (and `null` notice fields), and HTTP `422` (`NO_NOTICE_CONTENT`) is only returned when the report has neither text nor a notice screenshot to check.

## 6. Access Control & Reporter Identity on `GET /reports` and `GET /reports/{id}`
- **Backend Doc §2 & Master Prompt §6:** "Voters do NOT log in. They only see alerts", whereas `LOCKED CHANGE — 3 Dec 2026` says voters sign up / log in to report.
- **Question:**
  1. Should `GET /reports` and `GET /reports/{id}` be public (so unauthenticated users can view Screen 2 Map) or require a JWT?
  2. Should `reporter_id` (an opaque UUID, with no name/phone/email) be included in `GET /reports` / `GET /reports/{id}` so the Confirm UI can disable the "I confirm" button on the user's own report, or should `reporter_id` be omitted for `voter`/public callers (`is_own_report` computed only when authenticated)?

## 7. Endpoints Needed by Frontend Features but Absent from Section 7
`AGENTS.md` §2 states no extra endpoints beyond `GET /polling-units?q=` and `GET /alerts?lang=` may be added without writing in `QUESTIONS.md`. The following features in the docs do not have dedicated endpoints in Section 7:
1. **Admin Evidence Pack Export** (Master Prompt §3 & §7, Backend Doc §8 & Step 10): "Export one report as a file: report text + photo hash + confirmations + notice check result + audit log rows." Should we add `GET /reports/{id}/evidence-pack` (admin only), or should the frontend export directly from `GET /reports/{id}`?
2. **Observer Dashboard Grouping + Danger Level** (Master Prompt `LOCKED CHANGE` & `AGENTS.md` §2): Grouping by problem type and area with `Low = 1`, `Medium = 2`, `High = 3+` confirmed reports. Should the frontend compute this client-side from `GET /reports`, or should backend provide a `GET /reports/summary` endpoint?
3. **Current User / Session Restore (`GET /auth/me`)**: After page reload with a stored JWT, how should the frontend restore user `id` and `role` — decode JWT claims / `localStorage`, or add `GET /auth/me`?
4. **Private Storage Buckets & Media Playback** (Backend Doc §6): "3 private Supabase storage buckets — photos, videos, voice. Voters never get a direct link to the original file, only playback / view through the app." Confirm whether `GET /reports/{id}` returns short-lived signed Supabase Storage URLs for `photo_url`, `video_url`, `voice_url`, and whether `GET /reports` should omit raw media URLs for unauthenticated voters.

## 8. Multiple Confirmations & Status Transitions
- **`AGENTS.md` §2:** Danger level is `Low = 1 confirmed, Medium = 2, High = 3+ confirmed for same problem in same area.`
- **Backend Doc §7:** On first valid confirm, `status` becomes `confirmed`.
- **Question:** Can a second or third different observer also call `POST /reports/{id}/confirm` on an already `confirmed` report (to add another confirmation), or is `POST /reports/{id}/confirm` only allowed when `status === "reported"`?

## 9. Audio Alert Storage & `GET /alerts?lang=` Behaviour
- **`AGENTS.md` §2:** "Voice alerts = pre-recorded human audio files only... If recordings are missing, hide the speaker button."
- **Question:** Will pre-recorded audio URLs be returned by the backend in `GET /alerts?lang=` (`audio_url`, nullable), or mapped to static files in the frontend by `(category, lang)`? Also, should `POST /reports/{id}/alert` generate/store all 5 text versions (`pcm`, `ha`, `yo`, `ig`, `en`) at creation time?

## 10. Photo Re-upload Mention in Backend Doc §7
- **Backend Doc §7:** "If a photo is re-uploaded, it gets a new hash and a new audit row."
- **Question:** There is no `PUT` / `PATCH /reports/{id}` or `POST /reports/{id}/media` endpoint in Section 7. Is photo re-upload out of scope for the MVP (since reports are immutable after creation), or is an endpoint planned?

## 11. Photo Verify Endpoint
- Added on request for the Verify button: `GET /reports/{id}/photo-verify` (observer/admin only) and `GET /demo/reports/{id}/photo-verify` (demo rows only, no login). A separate endpoint lets the backend enforce the role check; it returns no photo URL and no identity.
- **Question:** Verify shows the SHA-256 saved at upload. Should it also re-hash the stored file and report "still matches"?

## 12. "All Good Here" Endpoints and Checklist Placement
- Added on request: `POST /all-good` (voter/observer) and `POST /demo/all-good` (demo rows only). Counts are returned inside the existing `GET /polling-units`, so there is no new GET endpoint.
- The election-day checklist sits inside the existing Help page, so there is no new screen.
- **Question:** What should short, medium, and long queue mean (number of people, or minutes)? Today each person decides.

## 13. Anonymous Reports and Withdraw Code
- Added on request: `POST /reports/withdraw` and `POST /demo/reports/withdraw` (demo rows only). The private code is the permission, so no login is needed. The withdraw form sits on the Report and My Report pages, so there is no new screen.
- Anonymous still needs a login. `reporter_id` stays in the database only to stop a person confirming their own report; the API never returns it to anyone else, admins included.
- A withdrawn report is hidden, not deleted: the row, files, and audit trail stay in the private database.
- **Questions:**
  1. Once confirmed but not yet alerted, withdrawal is refused (safest reading). Should it be allowed?
  2. Should the photo, voice, and video files be deleted for good on withdrawal, and after how long?

## 14. Names, Change Name, and Who Can Be an Observer
- Added on request: optional `full_name` on `POST /auth/signup`, and `PATCH /auth/me` to change it. The name lives only in Supabase Auth, so there is no migration. Only the owner ever receives it; no report, alert, or admin list carries it.
- **Questions:**
  1. **Answered (13 Dec 2026): observers need team approval.** Voter sign up stays open. Added on request: `POST /auth/observer-request`, `GET /admin/observers`, `PATCH /admin/observers/{user_id}/access`, and `403 SAME_PERSON_FORBIDDEN` when the reporter's second account (same mailbox or same phone) acts on their report. Team admins now see the name and email of people who ask. Still open: a person with two emails **and** two phones cannot be caught by the app, so the team must know each observer. How will the team check who a person is?
  2. An All-Clear must come from someone other than the reporter, but the observer who confirmed may also send it. Should it need a third person?

## 15. Font licence for the phone redesign (15 Dec 2026)
- **`AGENTS.md` §5:** only MIT / Apache / BSD dependencies.
- **Redesign plan:** self-host Be Vietnam Pro. Its licence is the SIL Open Font License (OFL-1.1). It is free to use and self-host, but it is not on the list. Inter, the font in use now, is also OFL.
- **Answered (15 Dec 2026): yes, fonts may use OFL-1.1.** Be Vietnam Pro and Inter are now served by the app itself, so the app no longer asks Google for fonts.
- Be Vietnam Pro has no ɓ ɗ ƙ (Hausa), ṣ (Yoruba) or ṅ (Igbo). Text in those three languages therefore uses Inter. English and Pidgin use Be Vietnam Pro.

## 16. Backend needs found in the web app redesign (15 Dec 2026)
The frontend does not fake any of these. Each needs a backend decision first.
- **Unread alerts on every device:** "New" and "Unread" are kept on this phone only. A second phone shows the same alert as new.
- **Push notifications:** a person sees a new alert only when the app is open.
- **Time of confirmation:** `GET /alerts` and `GET /incidents` do not return when the observer confirmed, so "How we know this" shows only the report time and the alert time.
- **"I could not verify this":** an observer can confirm or reject. There is no way to save "I went, but I could not tell".
- **Safe offline sending:** a report is never queued and sent later. That needs a server key that stops the same report arriving twice.

## 17. Found while adding motion and freshness (16 Dec 2026)
- **The app now asks again every 30 seconds** (Home, Alerts, My Report, and the menu counts) while it is open and in front. Before, nothing changed until a person moved or tapped. The page says "Updated 14:32 WAT", not "Live". **Question:** is that fine for the free server on a busy day, or should it be 60 seconds? It is one number: `REFRESH_MS` in `src/hooks/use-now.ts`.
- **Time of confirmation** (see 16) is still missing from the two public lists. The public timeline shows "Confirmed" with no time, and the activity list has no "confirmed" line. Observers do see the time.
- **The alert text says "Go vote, or wait for INEC official" for every problem**, also for violence. The brief asks for stay-away words there. The server writes that text, so the frontend did not change it.

## 18. Found while adding colours, the unit card and the guide line (16 Dec 2026)
- **Email code at sign up needs the backend.** `POST /auth/signup` makes the account and signs the person in at once. There is no address to check a code or send a new one. The screen is ready (`src/components/email-code-step.tsx`, with tests) but no page uses it. It needs: a "check code" and a "send again" address, the codes `INVALID_CODE` and `CODE_EXPIRED`, a limit on tries, and a tested mail sender in Supabase.
- **The server cannot save a new polling unit.** "Yes, this is my unit" is kept on this phone only. It needs `polling_unit_code` in `PATCH /auth/me`.
- **Confirmed pins keep the colour of their danger word.** One design note asked for green. Green already means "All good here" and All-Clear, so a green pin on a fight could look safe. **Question:** is that fine?
- **A confirmed fight can still be "Low"**, because the danger word only counts confirmations. The app then hides the way there and says "keep your distance", but the tag says Low. **Question:** should violence start at a higher word?
- **Polling unit places** come from our seed list. Has somebody checked each one on a map?

## 19. Found while joining sign up, the email code and the saved unit (16 Dec 2026)
The backend work in `78cc37f` answers these parts of 16, 17 and 18: the email code addresses, `polling_unit_code` in `PATCH /auth/me`, `confirmed_at`, and the violence alert words. The frontend now uses them. These points are still open:
- **The live server may be older than this branch.** When checked on 16 Dec 2026, the Railway server did not have the new addresses. They were tested only against a stand-in server. Deploy the backend first, then the frontend.
- **The server does not enforce the email code.** `POST /auth/signup` marks the email as confirmed at once, so sign in never says "email not confirmed". The app remembers an unconfirmed email on that phone only. On another phone the person gets in with no code. **Question:** should sign in refuse an account until the code is used?
- **`POST /auth/email-code/send` can create accounts.** It uses `should_create_user: True`, so an unknown email gets an account with no password. `False` looks safer.
- **Supabase must send the 6 numbers.** The email template needs the code itself, not only a link, and a tested mail sender. Nobody has seen a real email arrive yet.
- **If the server cannot send the code**, the person can "Go on, confirm email later". This shows only when sending fails. **Question:** is that fine, or should sign up stop there?
- **Polling units have no ward name**, only a ward number inside the code. The seeded codes (like `FCT/AMAC/01/001`) may not look like the number on a voter card.
- **The server cannot save a person's language.** It stays on the phone.
- **Words:** the landing page says "Report an incident". Inside the app it is still "Report a problem". **Question:** should both be the same?
- **New Pidgin words are a draft** until a native speaker checks them.

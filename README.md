# PollSentry

**Report. Confirm. Alert.** A voter reports a problem at a polling unit, a different person confirms it, and only then do other voters get a short, calm alert in Pidgin.

Track 4, AI4Elections Hackathon 2026 (Rise Networks, Nigeria).

| | |
| --- | --- |
| **Live app** | https://pollsentry.vercel.app |
| **Live API** | https://pollsentry-backend-production.up.railway.app/docs |
| **Cost to run** | ₦0: free tiers only, no paid API, no SMS |

> PollSentry is an independent project. It does **not** send anything to INEC, and INEC does not use it or have a login.

## Try it in two minutes

1. Open https://pollsentry.vercel.app and tap **Try demo**. You do not need an account.
2. Turn your sound on. A voice walks you through 10 short steps as a voter, then an observer, then the team admin.
3. Tap the app at any time to take over. Tap **Play** to go back to the guide, or **Restart** for clean data.

The demo uses sample data only, kept apart from real reports.

## The problem

On election day, a rumour about one polling unit can travel faster than the truth. A false message can frighten people away from voting, and a real problem can stay hidden. PollSentry puts one simple check in between: **nobody can raise an alert alone.**

## How it works

| Step | Who | What happens |
| --- | --- | --- |
| **1. Report** | Voter or observer | Picks a problem by picture, the polling unit and how serious it is. Can add words, a photo, a video, a voice note and a map pin. |
| **2. Confirm** | A different observer | Says if it is true, then runs the Notice Checker, which compares the report with saved notices. |
| **3. Alert** | Everyone | Sees a calm alert with no reporter name. When the problem ends, an All-Clear follows. |

This is the kind of alert voters read:

> Abeg, for Maitama GSS Gate, dem say fake INEC paper dey circulate. No fear, no fight. Voting closes 2:30 PM, anyone in queue before then go vote.

The app works in English and Pidgin. Alert text is also stored in Hausa, Yoruba and Igbo.

## Safety rules

The server enforces these rules, so changing the screen cannot get around them.

- **Two people, always.** You cannot confirm your own report. A second account with the same mailbox or the same phone is refused too.
- **Observers are approved by the team.** Anyone can ask, but only a team admin can say yes.
- **No early alert.** An alert needs a confirmed report and a finished notice check. A fake-notice alert also needs a matching notice.
- **No guessing.** The Notice Checker answers `matched`, with a title and source link, or `unverified`. It never makes up a match.
- **Reporters stay private.** Names and phone numbers never appear on reports or alerts. A voter can report anonymously, and can withdraw a report with a private code until it is confirmed.
- **Photos are protected.** The public copy has detected faces blurred and its hidden location data removed. The uploaded photo's SHA-256 fingerprint is saved and never changed.
- **Changes leave a trail.** Every status change adds a row to an audit log. Each row is linked to the one before it, so an edited row can be found.

The danger level is a plain count of confirmed reports of the same problem in the same area: 1 is Low, 2 is Medium, 3 is High, 4 or more is Critical. No AI score is involved.

### What it cannot do yet

- **Notices are samples.** The 6 saved notices are short demo summaries with links to official pages. They are marked `[Demo Sample]`.
- **Only 10 polling units are loaded,** all in Abuja (FCT).
- **Two phones and two emails can still fool it.** The team must know each observer before approving them.
- **Face blur is automatic** and can miss a face.
- **The guided demo voice is English only.** We want a real Pidgin speaker, not a computer voice.

## How it is built

| Part | Tools | Where it runs |
| --- | --- | --- |
| Frontend (`src/`) | React, TypeScript, Vite, Tailwind, Leaflet, OpenStreetMap | Vercel |
| Backend (`backend/`) | FastAPI, SQLModel | Railway |
| Data, login and files | Supabase (Postgres, Auth, private Storage) | Supabase |

The API contract is [`openapi.yaml`](openapi.yaml). Open design questions are in [`QUESTIONS.md`](QUESTIONS.md).

---

# For developers

## Run the app on your computer

You need Node.js and [pnpm](https://pnpm.io). This runs the screens on your computer with the live backend, so use **Try demo** and do not send test reports as a real user.

```powershell
git clone https://github.com/am-Oche/PollSentry.git
cd PollSentry
pnpm install
$env:VITE_API_URL = "https://pollsentry-backend-production.up.railway.app"
pnpm dev
```

Open http://localhost:5173. On Mac or Linux, replace the `$env:` line with `export VITE_API_URL=https://pollsentry-backend-production.up.railway.app`.

## Run the backend too

You need Python 3.12 and your own free Supabase project (see [Database setup](#database-setup)). Copy `.env.example` to `.env` and fill it in, then run this from the project folder:

```powershell
python -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -e ./backend pytest httpx faker
backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --reload
```

http://127.0.0.1:8000/health should return `{"ok":true}`. Without `VITE_API_URL`, the frontend uses this local backend.

## Run the tests

```powershell
# Frontend (the first line is needed once)
pnpm exec playwright install chromium
pnpm test
pnpm lint
pnpm build

# Backend (no Supabase needed)
cd backend
.venv\Scripts\python.exe -m pytest -q

# Check that no row of the audit log was changed (needs your database)
.venv\Scripts\python.exe -m app.services.audit
```

## Settings

Never commit `.env` or real secrets.

| Variable | Purpose |
| --- | --- |
| `DOMAIN` | Host domain (`localhost` on your computer) |
| `ENVIRONMENT` | `local`, `staging` or `production` |
| `PROJECT_NAME` | API title |
| `BACKEND_CORS_ORIGINS` | Frontend addresses allowed to call the backend, separated by commas |
| `SECRET_KEY` | App secret key |
| `SUPABASE_URL` | Supabase project address |
| `SUPABASE_KEY` | Supabase `service_role` key. Backend only; never put it in the frontend |
| `POSTGRES_SERVER`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Supabase Postgres connection |
| `FIRST_SUPERUSER` | First admin email |
| `FIRST_SUPERUSER_PASSWORD` | First admin password, 12 to 72 characters. To change it, change this value and redeploy; the live server updates Supabase when it starts |
| `VITE_API_URL` | Frontend only: backend address (default `http://127.0.0.1:8000`) |

## Database setup

In the Supabase SQL Editor, run all 12 files in [`backend/supabase/migrations/`](backend/supabase/migrations/) in number order, from `0001` to `0012`. Do not use Alembic on Supabase: it does not turn on row security or create the private file storage.

The first file also adds the 10 polling units and 6 sample notices. Supabase pauses a free project after about a week without use, so open it before a demo.

## Deploy

**Backend on Railway**

1. Create a service from this GitHub repo and set its root directory to `backend`, so Railway builds [`backend/Dockerfile`](backend/Dockerfile).
2. Add the backend variables above. Set `ENVIRONMENT` to `production` and put your frontend address in `BACKEND_CORS_ORIGINS`.
3. Run any new database files in Supabase **before** you deploy.
4. Check that `https://<your-backend>/health` returns `{"ok":true}`.

**Frontend on Vercel**

1. Import the repo as a Vite project.
2. Set `VITE_API_URL` to the backend address, then deploy.

The Docker image runs on other hosts too. [`render.yaml`](render.yaml) is there for Render, but the live backend is on Railway.

## Change the guided demo

The words and hand movements are in [`src/data/demo-tour.ts`](src/data/demo-tour.ts). The sound files are `public/audio/demo/en-1.mp3` to `en-10.mp3`.

To add Pidgin, record all 10 steps with a real person, save them as `pcm-1.mp3` to `pcm-10.mp3`, and add `'pcm'` to `VOICE_LANGS` in that file.

## Team

| Name | GitHub | Work |
| --- | --- | --- |
| David | [@am-Oche](https://github.com/am-Oche) | Project lead, frontend and integration |
| Ayo | [@Emma-456](https://github.com/Emma-456) | Backend, voice demo and observer approval |
| Adeoluwa | [@adeoluwa31](https://github.com/adeoluwa31) | Frontend, design and map |

## Licence

PollSentry is open source under the [MIT License](LICENSE).

It builds on other people's open work, including [shadcn-admin](https://github.com/satnaing/shadcn-admin) (MIT), [Leaflet](https://leafletjs.com) (BSD-2-Clause) and [FastAPI](https://fastapi.tiangolo.com) (MIT). Map data is © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

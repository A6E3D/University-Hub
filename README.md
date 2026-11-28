# University Hub

**Everything on campus. One map.** University Hub puts University of Saskatchewan campus events, clubs and safety reports on one live campus map. Students find events and clubs, sign up, and report hazards; club executives publish events and place them on the map; general admins approve clubs and moderate reports.

CMPT 370 · Team 23 (Pterodactyl Cyborg) · Mir Shabab Hasnat (pnh498), Borhan Uddin (hvr193), Muhammad Abeed Hassan (gva135), Harris Massroor (bgl742)

---

## Easy setup (for the TA)

Everything runs on your computer with one command: the app, a local Supabase (database, sign-in, photo storage), two ready-made accounts and demo data. No `.env` files, Supabase account or Google account needed.

1. Install and start **[Docker Desktop](https://www.docker.com/products/docker-desktop/)** (check with `docker compose version`).
2. Get the code and start it:

   ```
   git clone https://git.cs.usask.ca/cmpt370-group/cmpt370-project.git
   cd cmpt370-project
   docker compose up --build
   ```

3. Wait until the output settles (first run: several minutes), then open **http://localhost:5173**.
4. Press **Get Started**, then **Demo admin** or **Demo student**, then **Sign in**:

   | Account | Email | Password |
   |---|---|---|
   | Admin (also runs every demo club) | `admin@example.com` | `admin-password` |
   | Student (has clubs, sign-ups and liked photos) | `student@example.com` | `student-password` |

Stop with `Ctrl+C`. More detail (reset, ports, what runs): [Docker details](#docker-details).

---

## Contents

1. [Easy setup (for the TA)](#easy-setup-for-the-ta)
2. [Features](#features)
3. [Tech stack](#tech-stack)
4. [Prerequisites](#prerequisites)
5. [Docker details](#docker-details)
6. [Manual installation](#manual-installation)
7. [Using the product](#using-the-product)
8. [Running the tests](#running-the-tests)
9. [Project structure](#project-structure)
10. [Auth flow](#auth-flow)
11. [Troubleshooting](#troubleshooting)

---

## Features

| Epic | What you can do |
|---|---|
| **Campus events (E1A)** | Browse upcoming events with a "Happening now" badge; filter Free / Paid and search by name (kept in the URL); "I'm Going" and My Events; executives draft, publish, edit and cancel events |
| **Community incidents (E2A)** | Report an incident with a location and get an `INC-` reference; heat map with category, severity and date filters; vote "I see this too" (±5 net votes moves severity); admin moderation and status tracking; "N reports from M people" per building, reporters stay anonymous |
| **Clubs (E3)** | Request a club with founding executives; admin approves or rejects; club portfolio with executives, members, events and photos; join / leave |
| **Campus map (E4)** | Live map dashboard with event and incident pins, building labels and search; Today / This week / All upcoming; executives place or move their event's pin |
| **Instant signals** | **Incident now** and **Activity now**: one tap marks your location for 12 hours on the heat map, with a 10-minute cooldown and per-building counts |

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui, Leaflet / react-leaflet (OpenStreetMap tiles) |
| Backend | Python 3.14, FastAPI, SQLAlchemy 2 (async) + asyncpg, Pydantic, Poetry |
| Database and auth | Supabase: Postgres, Auth (Google OAuth), Storage |
| Tests | pytest, pytest-asyncio, httpx, aiosqlite (in-memory database); ESLint and the TypeScript build |

## Prerequisites

**Easy setup (Docker):** only Git and Docker are needed.

| Tool | Version | Check with |
|---|---|---|
| Git | any recent | `git --version` |
| Docker Desktop (or Docker Engine) | any recent, with Compose v2 | `docker compose version` |

**Manual installation:** everything below instead of Docker.

| Tool | Version | Check with |
|---|---|---|
| Python | **3.14** | `python3.14 --version` (Windows: `py -3.14 --version`) |
| Poetry | **2.x** | `poetry --version` |
| Node.js | **20.19+ or 22.12+** (needed by Vite) | `node -v` |
| npm | 10+ (tested with 11.19) | `npm -v` |
| A Supabase project | free tier | [supabase.com](https://supabase.com) |
| A Google Cloud OAuth client | for "Sign in with Google" | [console.cloud.google.com](https://console.cloud.google.com) |

All Python and npm libraries are installed by `poetry install` and `npm ci` from the lock files (`backend/poetry.lock`, `frontend/package-lock.json`), so everyone gets the same versions.

---

## Docker details

The steps are in [Easy setup (for the TA)](#easy-setup-for-the-ta). The demo accounts:

| Demo account | Email | Password | What it shows |
|---|---|---|---|
| Admin | `admin@example.com` | `admin-password` | General admin, and president of every demo club (Admin pages, managing events and club pages) |
| Student | `student@example.com` | `student-password` | A normal student with followed clubs, event sign-ups and liked photos |

You can also press **Create account** to make a new account with any email and password (6+ characters); it goes through the setup wizard like a new user.

- Stop with `Ctrl+C`. `docker compose up` again keeps your data; `docker compose down -v` wipes it and starts fresh next time.
- The local copy has no Google sign-in (that needs real Google credentials), so the sign-in page shows email and password instead.
- An internet connection is still needed for the map tiles (OpenStreetMap) and the demo photos (picsum.photos).
- Ports 5173 (site), 8000 (API, docs at http://localhost:8000/docs) and 54321 (local Supabase) must be free.

What runs and why is in [docs/docker.md](docs/docker.md).

---

## Manual installation

Against a hosted Supabase project, with Google sign-in. Not needed if you used Docker.

### 1. Get the code

```
git clone https://git.cs.usask.ca/cmpt370-group/cmpt370-project.git
cd cmpt370-project
```

### 2. Supabase setup

1. Create a project at [supabase.com](https://supabase.com).
2. Collect `DATABASE_URL`, `SUPABASE_URL` and the anon key (see the environment tables below).
3. The backend creates its tables on startup. It never alters existing tables, so **run every file in `backend/sql/` once, in date order**, in the Supabase **SQL Editor**:

| File | What it does |
|---|---|
| `2026-10-20-shabab-user-roles.sql` | Adds user roles |
| `2026-10-24-shabab-incident-heatmap-index.sql` | Index for the heat map |
| `2026-11-08-drop-is-club-admin.sql` | Removes the old club-admin flag (executives of approved clubs manage them) |
| `2026-11-09-shabab-user-profile.sql` | Setup-wizard profile fields |
| `2026-11-10-borhan-building-coordinates.sql` | Corrects building coordinates and moves existing events to them |
| `2026-11-24-abeed-club-page.sql` | Club portfolio fields and the photo gallery table |
| `2026-11-24-abeed-club-media-likes.sql` | Likes and saves on gallery photos (run after the club page file) |
| `2026-11-24-abeed-club-media-storage.sql` | The `club-media` storage bucket and who may upload to it (run after the club page file) |
| `2026-11-25-abeed-user-profile.sql` | Profile page fields (avatar, cover) |
| `2026-11-26-shabab-student-events.sql` | Lets any student post an event with no hosting club |
| `2026-11-27-shabab-club-name-lower-unique.sql` | Club names unique regardless of case |
| `2026-11-27-shabab-club-requester-set-null.sql` | Deleting a club's founder no longer deletes the club |

Every file is safe to re-run. On a brand-new database some of them have nothing to change, which is fine.

### 3. Google OAuth setup

There are **two different redirect URLs**, one for Google and one for Supabase. Don't mix them up.

1. **Google Cloud Console** → APIs & Services → Credentials → Create Credentials → OAuth client ID → Web application:
   - **Authorized JavaScript origins:** `http://localhost:5173`
   - **Authorized redirect URIs:** `https://<project-ref>.supabase.co/auth/v1/callback` (Supabase's own callback; Google redirects here, not to the app)
   - Copy the **Client ID** and **Client Secret**.
2. **Supabase Dashboard → Authentication → Sign In / Providers → Google:** enable it and paste the Client ID and Client Secret.
3. **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs:** add `http://localhost:5173/**`. The app redirects to `/dashboard` after sign-in (`frontend/src/providers/auth-provider.tsx`), and the `/**` wildcard covers it.

### 4. Backend

```
cd backend
poetry install
cp .env.example .env        # Windows: copy .env.example .env
# fill in .env (table below)
poetry run uvicorn backend.backend_api:app --reload --port 8000
```

The API runs at http://localhost:8000, with interactive docs at http://localhost:8000/docs. `GET /health` checks the database connection.

#### Environment variables (`backend/.env`)

| Variable | Where to find it | Notes |
|---|---|---|
| `DATABASE_URL` | Supabase → **Connect** → **Session pooler** | Change the scheme from `postgresql://` to `postgresql+asyncpg://` and put in your database password |
| `SUPABASE_URL` | Supabase → Project Settings → API | Used to fetch Supabase's public JWKS to verify access tokens (`auth.py`); no shared secret needed |
| `SUPABASE_KEY` | Supabase → Project Settings → API | Optional; only needed if you use the `supabase-py` client directly |
| `CORS_ORIGINS` | — | Comma-separated origins allowed to call the API, e.g. `http://localhost:5173` |
| `ADMIN_EMAILS` | — | Comma-separated emails that become general admins when their profile is created or next loaded |
| `ENVIRONMENT` | — | Free-form, e.g. `development` |

### 5. Frontend

In a second terminal:

```
cd frontend
npm ci
cp .env.example .env        # Windows: copy .env.example .env
# fill in .env (table below)
npm run dev
```

The app runs at http://localhost:5173. Vite only reads `.env` when it starts, so restart `npm run dev` after changing it.

#### Environment variables (`frontend/.env`)

| Variable | Where to find it | Notes |
|---|---|---|
| `VITE_API_URL` | — | Host and port of the backend **without** the protocol, e.g. `localhost:8000`; `http://` is added in `src/http-client.ts` |
| `VITE_SUPABASE_URL` | Supabase → Project Settings → API | The same project URL the backend uses |
| `VITE_SUPABASE_ANON_KEY` | Supabase → Project Settings → API | The **anon / publishable** key only. Never paste the secret or service-role key here: it's exposed to the browser |
| `VITE_TESTING_MODE` | — | Optional. `true` places you at a fixed campus location without asking for GPS, so on-campus features (Incident now, Activity now, pin placement) work from home. Default `false` |

### 6. Demo data

Sign in through the app once (with an email listed in `ADMIN_EMAILS`), then:

```
cd backend
poetry run python -m backend.seed
```

This seeds 13 campus buildings, incident categories, demo clubs, about 28 events re-timed relative to now (free and paid, with and without posters, some happening now) and incidents in every status. It's idempotent; re-run it whenever the demo events have passed. Clubs and events are only seeded once an admin profile exists.

On Windows, if `poetry` isn't on your PATH, use `py -3.14 -m poetry` in place of `poetry` in every command.

---

## Using the product

| Role | How you get it | What you can do |
|---|---|---|
| **Normal user** | Sign in and finish the setup wizard (Docker: the **Demo student** account) | Browse, filter and search events; RSVP and My Events; campus map; follow and join clubs; report incidents and vote; Incident now / Activity now |
| **Club executive** | Be a founding executive of an approved club (Docker: the **Demo admin** runs every demo club) | Everything above, plus create, publish, edit and cancel the club's events (Events → Manage), place and move event pins, edit the club page |
| **General admin** | Your email is in `ADMIN_EMAILS` (Docker: the **Demo admin** account) | Everything above, plus **Admin**: approve or reject club requests, moderate incident reports, update incident status (submitted → in progress → resolved), user directory |

A quick tour after seeding:

1. **Map (dashboard):** the live campus map with event and incident pins. Search buildings, filter with the chips, toggle the heat map, press **Incident now** or **Activity now**.
2. **Events:** Free / Paid / All, search, open an event, **I'm Going**, **View on map**.
3. **Clubs:** browse, open a club page, join, or **Request a new club**.
4. **Incidents:** report an incident, see My reports, vote on others.
5. **Admin** (admins only): approve the pending demo clubs and reports.

---

## Running the tests

```
# Backend: unit and integration tests on an in-memory SQLite database (no Supabase needed)
cd backend
poetry run pytest -v

# Frontend: static checks
cd frontend
npm run lint
npm run build
```

The full test plan, the test cases and the results per feature are in `docs/qa-plan.md` and on the GitLab wiki (Final Product).

---

## Project structure

```
.
├── docker-compose.yml       # The whole app with a local Supabase (docker compose up --build)
├── docker/                  # Local Supabase config: database roles, gateway (nginx)
├── backend/
│   ├── src/backend/
│   │   ├── backend_api.py   # FastAPI entrypoint: registers routers, CORS, startup
│   │   ├── auth.py          # Verifies Supabase access tokens (JWKS)
│   │   ├── deps.py          # Role checks: profile, admin, club executive
│   │   ├── db_helper.py     # Settings + async SQLAlchemy engine/session
│   │   ├── local_setup.py   # Docker only: tables, SQL, demo logins and demo data
│   │   ├── models/          # SQLAlchemy ORM models, one module per feature
│   │   ├── routers/         # One APIRouter module per feature
│   │   ├── services/        # Business logic behind the routers
│   │   ├── api_types/       # Pydantic request/response schemas
│   │   ├── seed/            # Demo data (python -m backend.seed)
│   │   └── cache/           # In-process TTL cache
│   ├── sql/                 # One-off SQL changes to existing tables
│   ├── scripts/             # One-off scripts (e.g. building footprints)
│   ├── tests/               # pytest suites, one per feature
│   ├── Dockerfile
│   ├── .env.example
│   └── pyproject.toml
├── frontend/
│   ├── src/
│   │   ├── pages/            # Route-level pages (landing, sign-in, dashboard, onboarding)
│   │   ├── features/         # One folder per feature (events, clubs, incidents, map, admin, dashboard)
│   │   ├── providers/        # ThemeProvider, AuthProvider (Supabase session), ProfileProvider
│   │   ├── components/       # App shell, route guards, CampusMap, shadcn ui/ components
│   │   ├── types/            # Shared API types
│   │   ├── lib/              # Supabase client, campus bounds, utils
│   │   ├── http-client.ts    # axios instance; attaches the Supabase access token
│   │   └── App.tsx           # Route definitions
│   ├── Dockerfile
│   ├── nginx.conf            # Serves the built site in Docker
│   ├── .env.example
│   └── package.json
└── docs/                     # Team plan, QA plan, QA evidence, Docker decisions
```

---

## Auth flow

1. Landing page (`/`) → **Get Started** → `/sign-in`.
2. `/sign-in` → **Continue with Google** → Google account picker → Supabase completes the OAuth exchange → redirected to `/dashboard`. In the Docker copy, `/sign-in` shows email and password instead (demo accounts are already set up and skip step 4).
3. `ProfileProvider` calls `GET /users/me`:
   - `404` → no profile yet → `RequireProfile` redirects to `/onboarding`.
   - `200` → show the dashboard.
4. `/onboarding` is a 3-step setup wizard (name and pronouns, campus role, program and year, interests). It calls `POST /users/me`, creating the profile, then redirects to `/dashboard`.
5. All authorization happens on the backend: `httpClient` attaches the Supabase access token as a `Bearer` header on every request, and `backend/src/backend/auth.py` verifies it before any route runs (against Supabase's JWKS when hosted, with the local shared secret in Docker). Role checks are in `deps.py`.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Docker: `port is already allocated` | Something else uses 5173, 8000 or 54321 (often `npm run dev` or `uvicorn`). Stop it and run `docker compose up` again. |
| Docker: the site never loads, or `setup` exits with an error | Run `docker compose logs setup backend` to see why. To start completely fresh: `docker compose down -v`, then `docker compose up --build`. |
| Docker: the Events page or map is empty | The demo events have passed. Run `docker compose run --rm setup` to re-time them. |
| `tenant/user postgres.<ref> not found` when the backend starts | The Supabase project is paused, or `DATABASE_URL` is out of date. Restore the project in Supabase and copy a fresh **Session pooler** string (with `postgresql+asyncpg://`). |
| `column users.<name> does not exist` (500 on `/users/me`, "Could not load your profile") | A SQL file in `backend/sql/` hasn't been run on your database. Run the missing ones in the SQL Editor. |
| `No time zone found with key America/Regina` (Windows) | Windows has no time zone database: `poetry run pip install tzdata`. |
| `No module named poetry` | Install it for Python 3.14: `py -3.14 -m pip install poetry`, then use `py -3.14 -m poetry …`. |
| The Events page or map is empty | The demo events have passed. Re-run `poetry run python -m backend.seed`. |
| "You're not on campus" for Incident now / Activity now | Expected off campus. For testing, set `VITE_TESTING_MODE=true` in `frontend/.env` and restart `npm run dev`, or fake a location in Chrome DevTools → Sensors. |
| Google sign-in returns to the wrong page or errors | Check the two redirect URLs in [Google OAuth setup](#3-google-oauth-setup). |
| A `.env` change has no effect | Restart the server: Vite and uvicorn only read `.env` when they start. |

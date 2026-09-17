# Project

FastAPI backend + Vite/React frontend, backed by Supabase (Postgres database + Google OAuth via Supabase Auth).

## Project structure

```
.
├── backend/
│   ├── src/backend/
│   │   ├── backend_api.py   # FastAPI app entrypoint - routes, CORS, startup
│   │   ├── auth.py          # Verifies Supabase access tokens (JWKS)
│   │   ├── db_helper.py     # Settings + async SQLAlchemy engine/session
│   │   ├── models.py        # SQLAlchemy ORM models
│   │   ├── api_types/       # Pydantic request/response schemas
│   │   └── cache/           # In-process TTL cache
│   ├── .env.example
│   └── pyproject.toml
│
└── frontend/
    ├── src/
    │   ├── pages/            # Route-level pages (landing, sign-in, dashboard, onboarding)
    │   ├── providers/        # ThemeProvider, AuthProvider (Supabase session)
    │   ├── components/       # ProtectedRoute, shadcn ui/ components
    │   ├── lib/               # Supabase client, misc utils
    │   ├── http-client.ts    # axios instance - attaches the Supabase access token
    │   └── App.tsx           # Route definitions
    ├── .env.example
    └── package.json
```

## Backend

### Setup

```
cd backend
poetry install
cp .env.example .env   # then fill in the values, see below
poetry run uvicorn backend.backend_api:app --reload --port 8000
```

The server runs at `http://localhost:8000`. On startup it connects to Supabase Postgres and creates the `users` table if it doesn't exist yet. `GET /health` is a quick sanity check that the DB connection works.

### Environment variables (`backend/.env`)

| Variable | Where to find it | Notes |
|---|---|---|
| `DATABASE_URL` | Supabase Dashboard → Project Settings → Database → Connect | Use the **Session pooler** connection string, and change its scheme from `postgresql://` to `postgresql+asyncpg://` |
| `SUPABASE_URL` | Supabase Dashboard → Project Settings → API | Used to fetch Supabase's public JWKS to verify access tokens (`auth.py`) - no shared secret needed |
| `SUPABASE_KEY` | Supabase Dashboard → Project Settings → API | Optional - only needed if you use the `supabase-py` client directly |
| `CORS_ORIGINS` | — | Comma-separated list of origins allowed to call this API, e.g. `http://localhost:5173` |
| `ENVIRONMENT` | — | Free-form, e.g. `development` |

### Supabase setup

1. Create a project at [supabase.com](https://supabase.com).
2. Grab `DATABASE_URL` and `SUPABASE_URL`/`SUPABASE_KEY` as described in the table above.
3. That's it for the database side - the backend creates its own tables on startup.

### Google OAuth setup

There are **two different redirect URLs** involved here - one for Google, one for Supabase - don't mix them up:

1. **Google Cloud Console** ([console.cloud.google.com](https://console.cloud.google.com) → APIs & Services → Credentials → Create Credentials → OAuth client ID → Web application):
   - **Authorized JavaScript origins**: `http://localhost:5173`
   - **Authorized redirect URIs**: `https://<project-ref>.supabase.co/auth/v1/callback` (Supabase's own callback endpoint - Google redirects here, not to your app directly)
   - Copy the generated **Client ID** and **Client Secret**.

2. **Supabase Dashboard → Authentication → Sign In / Providers → Google**:
   - Enable the Google provider.
   - Paste in the Client ID and Client Secret from step 1.

3. **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**:
   - Add `http://localhost:5173/**`.
   - This is the app URL Supabase is allowed to send the browser back to after a successful login. The frontend specifically redirects to `/dashboard` after sign-in (see `frontend/src/providers/auth-provider.tsx`), so this allowlist entry needs to cover that path - the wildcard `/**` does.

## Frontend

### Setup

```
cd frontend
npm install
cp .env.example .env   # then fill in the values, see below
npm run dev
```

The app runs at `http://localhost:5173`.

### Environment variables (`frontend/.env`)

| Variable | Where to find it | Notes |
|---|---|---|
| `VITE_API_URL` | — | Host:port of the backend, no protocol (`localhost:8000`) - `http://` is prepended in `src/http-client.ts` |
| `VITE_SUPABASE_URL` | Supabase Dashboard → Project Settings → API | Same project URL used by the backend |
| `VITE_SUPABASE_ANON_KEY` | Supabase Dashboard → Project Settings → API | The **anon/publishable** key only - never paste the secret/service-role key here, it's exposed to the browser |

## Auth flow

1. Landing page (`/`) → **Get Started** → `/sign-in`.
2. `/sign-in` → **Continue with Google** → Google account picker → Supabase completes the OAuth exchange → redirected to `/dashboard`.
3. `/dashboard` calls `GET /users/me`:
   - `404` → no profile yet → redirect to `/onboarding`.
   - `200` → show the dashboard.
4. `/onboarding` collects the user's name and calls `POST /users/me`, creating their profile row, then redirects back to `/dashboard` (which now succeeds).
5. All authorization happens on the backend: `httpClient` attaches the Supabase session's access token as a `Bearer` header on every request, and `backend/src/backend/auth.py` verifies it against Supabase's JWKS before any route runs.

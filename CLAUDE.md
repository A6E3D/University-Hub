# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Backend (`backend/`, Poetry, Python >=3.14)

```
cd backend
poetry install
poetry run uvicorn backend.backend_api:app --reload --port 8000
```

No test suite or lint config exists yet for the backend (`backend/tests/` is an empty placeholder package).

### Frontend (`frontend/`, Vite + React + TypeScript)

```
cd frontend
npm install
npm run dev       # dev server, http://localhost:5173
npm run build     # tsc -b && vite build
npm run lint       # eslint .
npm run preview
```

## Architecture

Two independent apps with no shared code: `backend/` (FastAPI, src-layout package `backend`) and `frontend/` (Vite/React, shadcn/ui on Tailwind v4, style `base-luma`). Both are backed by a single Supabase project (Postgres + Auth/Google OAuth). Full setup instructions (env vars, Supabase/Google OAuth configuration) are in the root `README.md` - read it before touching auth or DB config.

### Authorization model

All authorization happens on the backend, never the frontend or the database directly:

- The frontend's `http-client.ts` (axios) attaches the current Supabase session's access token as `Authorization: Bearer <token>` to every request, via a request interceptor that calls `supabase.auth.getSession()`.
- `backend/src/backend/auth.py` verifies that token itself by fetching Supabase's public JWKS (`{SUPABASE_URL}/auth/v1/.well-known/jwks.json`) and checking the ES256 signature - there is no shared secret. This project uses Supabase's newer asymmetric JWT signing keys; an optional `SUPABASE_JWT_SECRET` fallback exists in `Settings` for legacy HS256 projects but is unused here.
- The frontend's `ProtectedRoute` (gates `/dashboard` and `/onboarding` on having a session) is only a UX convenience, not a security boundary - it just avoids flashing protected pages before redirecting to `/sign-in`.

### Database access

`backend/src/backend/db_helper.py` builds a single async SQLAlchemy engine (asyncpg driver) via `Settings.database_url`, tuned for Supabase's connection pooler: `NullPool` + `statement_cache_size=0`, because pgbouncer in transaction mode doesn't support prepared statements and asyncpg's own statement cache breaks under it.

`models.py` defines the `Base` declarative base and the app's `User` model (`users` table), which has a FK to Supabase's own `auth.users.id`. Since `auth.users` lives outside this app's metadata, a minimal stub `Table` for it is registered in `Base.metadata` (schema="auth") purely so the FK can resolve - it is never created. Table creation happens explicitly in the FastAPI `lifespan` handler (`backend_api.py`) via `Base.metadata.create_all(..., tables=[User.__table__])`, not a blanket `create_all()`, specifically to avoid touching that stub.

`api_types/` holds Pydantic request/response schemas, kept separate from the SQLAlchemy models in `models.py`.

### Auth + onboarding flow

1. Landing (`/`) → "Get Started" → `/sign-in` → "Continue with Google" (`queryParams: { prompt: 'select_account' }` forces the account picker instead of silently reusing a cached Google session).
2. Google → Supabase completes the OAuth exchange → browser lands on `/dashboard` (the `redirectTo` in `providers/auth-provider.tsx`, not a dedicated callback route - `supabase-js` detects and exchanges the code from the URL automatically on load).
3. `DashboardPage` calls `GET /users/me`. A 404 means the Supabase auth user exists but has no profile row yet, and redirects to `/onboarding`. `POST /users/me` there creates the row - `id`/`email` always come from the verified token server-side, never from client input, only `full_name` is client-supplied - then redirects back to `/dashboard`, which now succeeds.
4. Sign-out (`DashboardPage`) calls `navigate('/')` *before* `supabase.auth.signOut()`, not after - this order matters, because clearing the session first triggers `ProtectedRoute`'s own redirect to `/sign-in`, racing with (and winning over) a post-hoc navigate to `/`.

### Frontend conventions

- Path alias `@` → `src/` (configured in both `tsconfig.app.json`/`tsconfig.json` and `vite.config.ts`; no `baseUrl` - it's deprecated under `moduleResolution: bundler` and unnecessary for `paths` to work).
- `providers/` holds React context providers mounted in `main.tsx` (`ThemeProvider`, `AuthProvider`), both following the same context+hook pattern (e.g. `useAuth()`, `useTheme()`).
- shadcn components live in `src/components/ui/`; add more with `npx shadcn@latest add <component>` (config in `components.json`).
- Routes are all declared in `App.tsx`; `cache/` (backend) and page-level auth checks are the only state management - no global store or data-fetching library is in use.

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Backend (`backend/`, Poetry, Python >=3.14)

```
cd backend
poetry install
poetry run uvicorn backend.backend_api:app --reload --port 8000
poetry run python -m backend.seed   # idempotent demo data
poetry run pytest -v                # backend tests (dev deps: pytest, pytest-asyncio, aiosqlite, httpx)
```

Backend tests in `backend/tests/` run against an in-memory SQLite database with `get_db` and `get_current_user` overridden, so they need no Supabase project; each file defines its own `env` fixture (see `test_clubs_api.py`). Who tests what, the test cases and the bug process are in `docs/qa-plan.md`. There is no lint config for the backend.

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

**Team ownership and contracts: see `docs/team-plan.md` - only edit files you own.** It assigns every model, router, schema, seed module and frontend feature folder to one of four people, freezes the DB schema (§4) and API contracts (§5), and lists shared files that need a heads-up before changing (§3.3). Import from submodules (`backend.api_types.events`), never through package `__init__` re-exports.

### Authorization model

All authorization happens on the backend, never the frontend or the database directly:

- The frontend's `http-client.ts` (axios) attaches the current Supabase session's access token as `Authorization: Bearer <token>` to every request, via a request interceptor that calls `supabase.auth.getSession()`.
- `backend/src/backend/auth.py` verifies that token itself by fetching Supabase's public JWKS (`{SUPABASE_URL}/auth/v1/.well-known/jwks.json`) and checking the ES256 signature - there is no shared secret. This project uses Supabase's newer asymmetric JWT signing keys; an optional `SUPABASE_JWT_SECRET` fallback exists in `Settings` for legacy HS256 projects but is unused here.
- `backend/src/backend/deps.py` holds the role checks every router uses: `get_current_profile` (403 if no `users` row yet), `require_admin`, and `get_managed_club_ids` / `ensure_can_manage_club`. Feature endpoints depend on `get_current_profile`, not `get_current_user`. Admin routers (`/admin/*`) apply `require_admin` at the router level.
- Roles: `users.role = 'admin'` is a general admin (approves clubs, moderates incidents, manages everything). Anyone who is an `executive` in `club_members` of an approved club manages that club - there is no `is_club_admin` flag. Emails in the `ADMIN_EMAILS` setting become admins on profile creation or next `GET /users/me` (promote only, never demote).
- The frontend's `ProtectedRoute` (session), `RequireProfile` (profile row) and `AdminRoute` (`role === 'admin'`) are only UX conveniences, not security boundaries - they just avoid flashing pages the backend would reject.

### Database access

`backend/src/backend/db_helper.py` builds a single async SQLAlchemy engine (asyncpg driver) via `Settings.database_url`, tuned for Supabase's connection pooler: `NullPool` + `statement_cache_size=0`, because pgbouncer in transaction mode doesn't support prepared statements and asyncpg's own statement cache breaks under it.

`models/` is a package with one module per feature owner (`user`, `building`, `club`, `event`, `incident`); `models/base.py` defines `Base`, `TimestampMixin` and a `check_in()` helper for enum-like `CheckConstraint`s. `users` has a FK to Supabase's own `auth.users.id`; since `auth.users` lives outside this app's metadata, a minimal stub `Table` for it is registered in `Base.metadata` (schema="auth") purely so the FK can resolve - it is never created. The `lifespan` handler (`backend_api.py`) calls `Base.metadata.create_all(..., tables=app_tables())`, where `app_tables()` is every table except the `auth` schema, so new models are created automatically without touching that stub. `create_all` never alters existing tables: column changes to an existing table go in `backend/sql/<date>-<name>-<what>.sql`, run once by hand in the Supabase SQL Editor.

`routers/` has one `APIRouter` module per feature, all registered up front in `backend_api.py` (`clubs` before `club_portfolio`, so `/clubs/requests/mine` wins over `/clubs/{club_id}`). `services/` holds business logic, `api_types/` the Pydantic request/response schemas, kept separate from the SQLAlchemy models. `seed/` is idempotent demo data (`python -m backend.seed`): each module exposes `async def seed(db, admin)`, run in the order in `seed/__main__.py`; data that needs an owner is skipped until an admin profile exists.

### Auth + onboarding flow

1. Landing (`/`) → "Get Started" → `/sign-in` → "Continue with Google" (`queryParams: { prompt: 'select_account' }` forces the account picker instead of silently reusing a cached Google session).
2. Google → Supabase completes the OAuth exchange → browser lands on `/dashboard` (the `redirectTo` in `providers/auth-provider.tsx`, not a dedicated callback route - `supabase-js` detects and exchanges the code from the URL automatically on load).
3. `ProfileProvider` calls `GET /users/me`. A 404 (no profile row yet) or a profile with `onboarded_at = null` (never finished the wizard) sets `needsOnboarding`, and `RequireProfile` redirects to `/onboarding`: a three-step setup wizard (name + pronouns, campus role + program/year, interests). New accounts finish with `POST /users/me`, existing ones with `PATCH /users/me`; both set `onboarded_at`. `id`/`email` always come from the verified token server-side, never from client input - then onboarding calls `refresh()` and redirects back to `/dashboard`.
4. Sign-out (account menu in `AppShell`) calls `navigate('/')` *before* `supabase.auth.signOut()`, not after - this order matters, because clearing the session first triggers `ProtectedRoute`'s own redirect to `/sign-in`, racing with (and winning over) a post-hoc navigate to `/`.

### Frontend conventions

- Path alias `@` → `src/` (configured in both `tsconfig.app.json`/`tsconfig.json` and `vite.config.ts`; no `baseUrl` - it's deprecated under `moduleResolution: bundler` and unnecessary for `paths` to work).
- `providers/` holds React context providers mounted in `main.tsx` (`ThemeProvider`, `AuthProvider`, `ProfileProvider`), all following the same context+hook pattern (`useTheme()`, `useAuth()`, `useProfile()` - the last exposes `profile`, `isAdmin`, `isClubAdmin`, `refresh`).
- `features/<feature>/` holds each feature's `pages/`, components, `api.ts` and `types.ts` (API contract types); `types/` holds shared ones (`UserProfile`, `Building`). Page components are named exports in kebab-case files.
- **Design system:** the Claude Design project "University Hub" (neo-brutalist: cream/paper/ink, 2px ink borders, hard `shadow-hard-*` shadows, Anton `text-display` headlines, DM Mono `text-eyebrow` labels, `brand-*` accent colours with fixed meanings). Tokens live in `index.css`; rules, colour meanings and screen patterns are in `docs/team-plan.md` §6 - follow them and never hard-code hex values. The shadcn components in `components/ui/` are already restyled to it (`Badge` has `mint`/`pink`/`orange`/`yellow`/`red`/`lavender` variants; `Button` `default` is the ink mono CTA). Text on a `bg-brand-*` colour is `text-ink`.
- Every signed-in page renders inside `AppShell` (top nav + account menu). Regular pages wrap their content in `<Page eyebrow=... title=...>` (`components/page.tsx`); signed-out pages use `PublicLayout`; full-bleed map pages fill AppShell's `<main>` directly.
- Maps always go through `components/map/campus-map.tsx` (`<CampusMap>`, react-leaflet + OSM tiles, bounded to campus; constants in `lib/campus.ts`). Children are react-leaflet layers and can use `useMap()`.
- shadcn components live in `src/components/ui/` (base-ui primitives: use the `render` prop, e.g. `<DropdownMenuTrigger render={<Button />}>`, not `asChild`); add more with `npx shadcn@latest add <component>` (config in `components.json`). Toasts: `toast()` from `sonner` (`<Toaster>` is mounted in `main.tsx`, themed via our `ThemeProvider`, not next-themes).
- Routes are all declared in `App.tsx` (every feature route already exists, pointing at its owner's page); `cache/` (backend) and page-level auth checks are the only state management - no global store or data-fetching library is in use.

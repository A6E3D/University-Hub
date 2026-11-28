# Running the whole app with Docker (all local)

Decided 2026-11-27 (Abeed, requested by Shabab so the TA needs no setup).

## For the TA

```
docker compose up --build
```

Wait until the output settles (first run: several minutes, images download and
build). Open http://localhost:5173, press "Demo admin" or "Demo student" on the
sign-in page, then Sign in. Nothing else: no .env file, no Supabase or Google
account. Stop with Ctrl+C; `docker compose down -v` also wipes the data.

## What runs

| Service | What it is | Port |
|---|---|---|
| db | Supabase's Postgres image | - |
| auth | Supabase Auth (GoTrue), email + password, auto-confirmed | via gateway |
| rest | PostgREST, only because Storage expects it | - |
| storage | Supabase Storage (the `club-media` bucket) | via gateway |
| gateway | nginx: one address, http://localhost:54321, for auth + storage | 54321 |
| setup | runs once: tables, `backend/sql/*.sql`, demo logins, demo data | - |
| backend | FastAPI | 8000 |
| frontend | built React site behind nginx | 5173 |

Start order: db -> auth/storage -> gateway -> setup -> backend -> frontend.

## Decisions

- **No Google locally.** Google sign-in needs real Google credentials. With
  `VITE_LOCAL_AUTH=true` (set only in docker-compose.yml) the sign-in page shows
  email + password instead. Hosted builds are unchanged.
- **Demo logins:** admin@example.com / admin-password, student@example.com /
  student-password (made by `backend/src/backend/local_setup.py`; shown on the page).
- **Secrets are in docker-compose.yml on purpose.** They are throwaway local
  values (Supabase's own documented demo JWT secret and keys), valid only
  against this local stack. Never reuse them anywhere real.
- **Token check:** the backend verifies HS256 tokens with `SUPABASE_JWT_SECRET`
  directly (small change in `auth.py`); hosted ES256 tokens still use JWKS.
- **Frontend values are baked in at build time** (Vite), so changing a URL needs
  `docker compose up --build`.
- **Not deployable as is:** `src/http-client.ts` always prepends `http://` to
  `VITE_API_URL`; this setup is for localhost only.

## Using it with the hosted Supabase instead

Run the backend and frontend the normal way (`poetry run uvicorn ...`, `npm run dev`)
with your own `.env` files. The local stack does not touch them.

## Not tested by the author

The author's environment cannot run Docker, so the first `docker compose up --build`
is the real test. Most likely trouble spots: image tags (copied from Supabase's
own docker-compose), the Python 3.14 image installing the backend's packages.

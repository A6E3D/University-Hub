"""One-time setup for the all-local Docker stack (`docker compose up`).

Run by the `setup` service in docker-compose.yml (Abeed, 2026-11-27); not used
with the hosted Supabase. Safe to re-run - every step skips what already exists.

1. create the app tables,
2. apply backend/sql/*.sql (storage bucket + upload rules; the rest are
   "safe to re-run" ALTERs),
3. create two demo accounts in the local auth server and their profiles,
4. load the demo data (the same seed as `python -m backend.seed`),
5. give the student account followed clubs, event sign-ups and liked photos.
"""

import asyncio
import json
import os
import urllib.error
import urllib.request
from pathlib import Path

import asyncpg

from backend.db_helper import get_settings
from backend.seed.__main__ import main as seed_main

SQL_DIR = Path(__file__).resolve().parents[2] / "sql"

# Also shown on the sign-in page in local mode (frontend sign-in-page.tsx).
DEMO_USERS = (
    # (email, password, full name, role) - the admin email must match ADMIN_EMAILS in docker-compose.yml
    ("admin@example.com", "admin-password", "Demo Admin", "admin"),
    ("student@example.com", "student-password", "Demo Student", "user"),
)


def _dsn() -> str:
    # SQLAlchemy's "postgresql+asyncpg://" -> plain asyncpg "postgresql://".
    return get_settings().database_url.replace("postgresql+asyncpg://", "postgresql://")


async def _wait_for_auth_and_storage(conn: asyncpg.Connection) -> None:
    """The auth and storage services create their own tables on first start;
    the SQL below needs them (auth.uid(), storage.buckets)."""
    for _ in range(90):
        ready = await conn.fetchval(
            "SELECT to_regclass('auth.users') IS NOT NULL AND to_regclass('storage.buckets') IS NOT NULL "
            "AND to_regclass('storage.objects') IS NOT NULL"
        )
        if ready:
            return
        await asyncio.sleep(2)
    raise RuntimeError("auth/storage tables never appeared - check `docker compose logs auth storage`")


# Files the local stack can't work without: the club-media bucket and its
# upload rules. If one fails, setup stops (and so does the backend, which
# waits for setup) instead of starting with uploads quietly blocked.
REQUIRED_SQL = ("-club-media-storage.sql",)


async def _apply_sql(conn: asyncpg.Connection) -> None:
    failed_required: list[str] = []
    for path in sorted(SQL_DIR.glob("*.sql")):
        try:
            await conn.execute(path.read_text(encoding="utf-8"))
            print(f"applied {path.name}")
        except Exception as exc:  # noqa: BLE001 - report every file first, then decide
            print(f"WARNING: {path.name} failed: {exc}")
            if path.name.endswith(REQUIRED_SQL):
                failed_required.append(path.name)
    if failed_required:
        raise RuntimeError(f"required SQL failed: {', '.join(failed_required)} - see the warnings above")


def _create_auth_user(email: str, password: str, full_name: str) -> None:
    """Creates a confirmed account through the auth server's admin API.
    Already exists (HTTP 422) is fine."""
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    request = urllib.request.Request(
        f"{get_settings().supabase_url}/auth/v1/admin/users",
        data=json.dumps(
            {"email": email, "password": password, "email_confirm": True, "user_metadata": {"full_name": full_name}}
        ).encode(),
        headers={"Authorization": f"Bearer {key}", "apikey": key, "Content-Type": "application/json"},
        method="POST",
    )
    for _ in range(30):
        try:
            urllib.request.urlopen(request, timeout=10)
            print(f"created login {email}")
            return
        except urllib.error.HTTPError as err:
            if err.code == 422:
                print(f"login {email} already exists")
                return
            raise
        except urllib.error.URLError:
            import time

            time.sleep(2)  # gateway/auth still starting
    raise RuntimeError("auth server never answered - check `docker compose logs auth gateway`")


async def _create_profiles(conn: asyncpg.Connection) -> None:
    # The profile row normally appears when someone finishes the onboarding
    # wizard; demo users get it (already onboarded) so the seed has an admin
    # and the TA lands straight on the dashboard.
    for email, _password, full_name, role in DEMO_USERS:
        await conn.execute(
            """
            INSERT INTO users (id, email, full_name, role, campus_role, onboarded_at)
            SELECT id, email, $2, $3, 'student', now() FROM auth.users WHERE email = $1
            ON CONFLICT DO NOTHING
            """,
            email,
            full_name,
            role,
        )


async def _give_student_activity(conn: asyncpg.Connection) -> None:
    """Runs AFTER the seed. The seed makes the admin the president of every demo
    club and the author of the events and photos; the student account would
    otherwise open to an empty profile. Gives it followed clubs, event sign-ups
    and a few liked / saved photos. Safe to re-run (ON CONFLICT DO NOTHING)."""
    student_id = await conn.fetchval("SELECT id FROM users WHERE email = $1", DEMO_USERS[1][0])
    if student_id is None:
        return
    await conn.execute(
        """INSERT INTO club_members (club_id, user_id, role)
           SELECT id, $1, 'member' FROM clubs WHERE status = 'approved' ORDER BY id LIMIT 6
           ON CONFLICT DO NOTHING""",
        student_id,
    )
    await conn.execute(
        """INSERT INTO event_signups (event_id, user_id)
           SELECT id, $1 FROM events WHERE status = 'published' AND start_time > now()
           ORDER BY start_time LIMIT 5
           ON CONFLICT DO NOTHING""",
        student_id,
    )
    await conn.execute(
        "INSERT INTO club_media_likes (media_id, user_id) SELECT id, $1 FROM club_media ORDER BY id LIMIT 8 ON CONFLICT DO NOTHING",
        student_id,
    )
    await conn.execute(
        "INSERT INTO club_media_saves (media_id, user_id) SELECT id, $1 FROM club_media ORDER BY id DESC LIMIT 4 ON CONFLICT DO NOTHING",
        student_id,
    )
    print("student demo activity ready")


async def main() -> None:
    from backend.db_helper import get_engine
    from backend.models import Base, app_tables

    async with get_engine().begin() as engine_conn:
        await engine_conn.run_sync(Base.metadata.create_all, tables=app_tables())
    await get_engine().dispose()
    print("tables ready")

    conn = await asyncpg.connect(_dsn())
    try:
        await _wait_for_auth_and_storage(conn)
        await _apply_sql(conn)
        for email, password, full_name, _role in DEMO_USERS:
            await asyncio.to_thread(_create_auth_user, email, password, full_name)
        await _create_profiles(conn)
    finally:
        await conn.close()

    await seed_main()

    conn = await asyncpg.connect(_dsn())
    try:
        await _give_student_activity(conn)
    finally:
        await conn.close()
    print("local setup done")


if __name__ == "__main__":
    asyncio.run(main())

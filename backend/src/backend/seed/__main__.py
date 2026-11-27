"""Demo data: `poetry run python -m backend.seed`. Idempotent - safe to re-run.

Each module below has one owner (docs/team-plan.md §3.3) and exposes
`async def seed(db, admin)`. Shared file - ask before changing the order.
"""

import asyncio

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.db_helper import get_engine, get_sessionmaker
from backend.models import Base, User, app_tables
from backend.seed import buildings, club_pages, clubs, events, incidents, live_activity, portfolio, showcase


async def _first_admin(db: AsyncSession) -> User | None:
    return await db.scalar(select(User).where(User.role == "admin").order_by(User.created_at).limit(1))


async def main() -> None:
    async with get_engine().begin() as conn:
        await conn.run_sync(Base.metadata.create_all, tables=app_tables())

    async with get_sessionmaker()() as db:
        admin = await _first_admin(db)
        if admin is None:
            print(
                "No admin profile yet - clubs, events and other demo data that need an owner are skipped.\n"
                "Add your email to ADMIN_EMAILS in backend/.env, sign in once through the app, then re-run."
            )

        # Order matters: events need clubs and buildings, and the portfolio
        # demo builds on clubs and events. `showcase` (extra data for every
        # screen) needs the buildings and categories. `club_pages` (Abeed's
        # club page demo: more events + event pictures) runs last because it
        # adds to the clubs `showcase` creates. `live_activity` (signals for the
        # heat map, more reports, student events) only needs buildings and
        # incident categories; re-running it tops up the 12-hour signals.
        for module in (buildings, incidents, clubs, events, portfolio, showcase, club_pages, live_activity):
            await module.seed(db, admin)
            await db.commit()
            print(f"seeded {module.__name__.rsplit('.', 1)[-1]}")

    await get_engine().dispose()


if __name__ == "__main__":
    asyncio.run(main())

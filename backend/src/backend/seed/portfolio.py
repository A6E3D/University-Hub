"""Owner: Harris Massroor (see docs/team-plan.md §3.3).

Runs last, so the seeded clubs and events already exist. AT-3.6 demo data
goes here (prompt H1).
"""

from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import User


async def seed(db: AsyncSession, admin: User | None) -> None:
    return None

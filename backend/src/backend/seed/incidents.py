"""Owner: Mir Shabab Hasnat (see docs/team-plan.md §3.3)."""

from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import IncidentCategory, User

CATEGORIES = [
    # (name, is_dangerous)
    ("Maintenance", False),
    ("Hazard to Health", False),
    ("Safety", True),
    ("Other", False),
]


async def seed(db: AsyncSession, admin: User | None) -> None:
    for name, is_dangerous in CATEGORIES:
        stmt = insert(IncidentCategory).values(name=name, is_dangerous=is_dangerous)
        await db.execute(
            stmt.on_conflict_do_update(
                index_elements=[IncidentCategory.name], set_={"is_dangerous": is_dangerous}
            )
        )

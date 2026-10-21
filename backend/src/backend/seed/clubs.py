"""Owner: Muhammad Abeed Hassan (see docs/team-plan.md §3.3)."""

from datetime import date

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import Club, ClubMember, User

CLUBS = [
    # (name, category, description)
    (
        "Computer Science Students' Society",
        "Technology",
        "Hackathons, tech talks and study nights for anyone interested in computing.",
    ),
    (
        "Huskies Chess Club",
        "Social",
        "Casual and competitive chess every week - all skill levels welcome.",
    ),
    (
        "Campus Cultural Collective",
        "Cultural",
        "Celebrating the many cultures on campus through food, music and festivals.",
    ),
]


async def seed(db: AsyncSession, admin: User | None) -> None:
    if admin is None:
        return

    for name, category, description in CLUBS:
        club = await db.scalar(select(Club).where(Club.name == name))
        if club is None:
            club = Club(
                name=name,
                category=category,
                description=description,
                status="approved",
                requested_by=admin.id,
                reviewed_by=admin.id,
                ratified_on=date.today(),
            )
            db.add(club)
            await db.flush()

        await db.execute(
            insert(ClubMember)
            .values(club_id=club.id, user_id=admin.id, role="executive", title="President")
            .on_conflict_do_nothing()
        )

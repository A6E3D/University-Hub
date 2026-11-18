"""Owner: Harris Massroor (see docs/team-plan.md §3.3).

Runs after the general club/event seed and provides the deterministic AT-3.6
portfolio scenario. Re-running only updates the demo rows below.
"""

from datetime import UTC, date, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import Building, Club, ClubMember, Event, User

CLUB_NAME = "Portfolio Demo Society"
EMPTY_CLUB_NAME = "Portfolio Empty State Club"
PAST_EVENTS = (
    "Portfolio Planning Session",
    "Campus Collaboration Night",
    "Student Leadership Workshop",
    "Community Project Showcase",
    "End-of-Term Portfolio Review",
)


async def _get_or_create_club(
    db: AsyncSession,
    admin: User,
    name: str,
    description: str,
) -> Club:
    club = await db.scalar(select(Club).where(Club.name == name))
    if club is None:
        club = Club(
            name=name,
            description=description,
            category="Academic",
            status="approved",
            requested_by=admin.id,
            reviewed_by=admin.id,
            ratified_on=date.today(),
        )
        db.add(club)
        await db.flush()
    return club


async def seed(db: AsyncSession, admin: User | None) -> None:
    if admin is None:
        return

    profiles = (
        await db.scalars(select(User).order_by(User.created_at).limit(3))
    ).all()
    if len(profiles) < 3:
        print("  portfolio: AT-3.6 needs 3 onboarded profiles; skipped")
        return

    club = await _get_or_create_club(
        db,
        admin,
        CLUB_NAME,
        "A seeded society used to demonstrate the complete club portfolio.",
    )
    await _get_or_create_club(
        db,
        admin,
        EMPTY_CLUB_NAME,
        "A seeded approved club used to demonstrate portfolio empty states.",
    )

    titles = ("President", "Vice-President", "Treasurer")
    for profile, title in zip(profiles, titles, strict=True):
        await db.execute(
            insert(ClubMember)
            .values(
                club_id=club.id,
                user_id=profile.id,
                role="executive",
                title=title,
            )
            .on_conflict_do_update(
                index_elements=[ClubMember.club_id, ClubMember.user_id],
                set_={"role": "executive", "title": title},
            )
        )

    building = await db.scalar(select(Building).order_by(Building.id).limit(1))
    now = datetime.now(UTC).replace(minute=0, second=0, microsecond=0)
    for index, title in enumerate(PAST_EVENTS, start=1):
        start = now - timedelta(days=index, hours=1)
        event = await db.scalar(
            select(Event).where(Event.club_id == club.id, Event.title == title)
        )
        if event is None:
            event = Event(
                club_id=club.id,
                organizer_id=profiles[0].id,
                title=title,
                description=f"{title}, hosted by {club.name}.",
                start_time=start,
                end_time=start + timedelta(hours=2),
                cost=0,
                free_food=False,
                location_text=building.name if building else "Campus",
                building_id=building.id if building else None,
                latitude=building.latitude if building else None,
                longitude=building.longitude if building else None,
                status="published",
            )
            db.add(event)
        else:
            event.start_time = start
            event.end_time = start + timedelta(hours=2)
            event.status = "published"

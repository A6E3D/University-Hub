"""Owner: Borhan Uddin (see docs/team-plan.md §3.3)."""

from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import Building, Club, Event, User
from backend.seed.clubs import CLUBS


def _poster(seed: str) -> str:
    return f"https://picsum.photos/seed/{seed}/800/450"


# (title, club index, building name, starts in (hours from now), duration (hours),
#  cost, free_food, what_to_bring, poster)
EVENTS = [
    ("Fall Hackathon Kickoff", 0, "Thorvaldson Building", -1, 3, "0", True, "Laptop and charger", _poster("hackathon")),
    ("Resume Review Night", 0, "Murray Library", 26, 2, "0", False, "A printed copy of your resume", _poster("resume")),
    ("Intro to Git Workshop", 0, "Physics Building", 74, 2, "5", False, "Laptop with Git installed", None),
    ("Blitz Chess Tournament", 1, "Place Riel", 50, 4, "10", False, None, _poster("chess")),
    ("Chess Lessons for Beginners", 1, "Arts Building", 122, 2, "0", True, None, _poster("lessons")),
    ("Diwali Night", 2, "Physical Activity Complex", 98, 4, "15", True, None, _poster("diwali")),
    ("International Food Fair", 2, "Place Riel", 170, 5, "0", True, "Reusable plate and cutlery", _poster("foodfair")),
    ("Club Mixer", 2, "Edwards School of Business", -30, 2, "0", False, None, _poster("mixer")),  # ended
]


async def seed(db: AsyncSession, admin: User | None) -> None:
    if admin is None:
        return

    clubs = {club.name: club for club in (await db.scalars(select(Club))).all()}
    buildings = {building.name: building for building in (await db.scalars(select(Building))).all()}
    now = datetime.now(UTC).replace(minute=0, second=0, microsecond=0)

    for title, club_index, building_name, starts_in, hours, cost, free_food, what_to_bring, poster in EVENTS:
        club = clubs[CLUBS[club_index][0]]
        if await db.scalar(select(Event.id).where(Event.club_id == club.id, Event.title == title)):
            continue

        building = buildings[building_name]
        start = now + timedelta(hours=starts_in)
        db.add(
            Event(
                club_id=club.id,
                organizer_id=admin.id,
                title=title,
                description=f"{title}, hosted by {club.name}. Everyone is welcome!",
                poster_url=poster,
                start_time=start,
                end_time=start + timedelta(hours=hours),
                cost=Decimal(cost),
                free_food=free_food,
                free_food_updated_at=now if free_food else None,
                what_to_bring=what_to_bring,
                location_text=building.name,
                building_id=building.id,
                latitude=building.latitude,
                longitude=building.longitude,
                status="published",
            )
        )

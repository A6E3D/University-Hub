"""Owner: Mir Shabab Hasnat. Extra demo data so every screen has something to
show: more clubs (plus pending / rejected requests for the admin tab), a
fortnight of events, and incidents in every status across campus.

Runs last. Re-running is safe: clubs and incidents are only added once, and
the showcase events are re-timed relative to *now* on every run, so the map
always has something "live now" and upcoming.

Users can't be faked (users.id is a FK to Supabase's auth.users), so the
first admin owns everything and other real profiles become club members.
"""

import random
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import Building, Club, ClubMember, Event, IncidentCategory, IncidentReport, User

# Every showcase incident's location_text starts with this (docs/team-plan.md
# §3.4.6). Deliberately not incidents.DEMO_TAG, so the AT-2.3A scenario's
# "Engineering Building already seeded?" check isn't affected.
TAG = "[showcase]"

CLUBS = [
    # (name, category, description, status)
    ("Ultimate Frisbee Club", "Sports", "Pickup games on the Bowl all fall, indoor league in winter. Discs provided.", "approved"),
    ("Pre-Med Society", "Academic", "MCAT prep, shadowing nights and study jams for future health professionals.", "approved"),
    ("Sustainability Club", "Volunteer", "Campus cleanups, repair cafés and pushing for a greener USask.", "approved"),
    ("Board Game Society", "Social", "Over 200 games on the shelf and a game night every Friday.", "approved"),
    ("Art Club", "Arts", "Open studios, figure drawing and an end-of-term gallery show.", "approved"),
    ("Robotics Team", "Technology", "We build competition robots. No experience needed - just curiosity.", "approved"),
    ("Film Society", "Arts", "Weekly screenings of classics and cult favourites, with free popcorn.", "pending"),
    ("Climbing Club", "Sports", "Bouldering sessions at the PAC wall and weekend trips.", "pending"),
    ("Midnight Snack Club", "Social", "Eating snacks at midnight.", "rejected"),
]


def _poster(seed: str) -> str:
    return f"https://picsum.photos/seed/uh-{seed}/800/450"


EVENTS = [
    # (title, club, building, room, starts in hours, duration hours, cost, free food, poster seed)
    # Live now
    ("Pickup Ultimate on the Bowl", "Ultimate Frisbee Club", "Physical Activity Complex", "Field by the north doors", -1, 3, "0", False, "frisbee"),
    ("Midterm Study Jam", "Pre-Med Society", "Murray Library", "2nd floor group zone", -2, 5, "0", True, "studyjam"),
    ("Art Club Open Studio", "Art Club", "Arts Building", "Room 207", -0.5, 2.5, "0", False, "studio"),
    # Later today
    ("Robot Build Night", "Robotics Team", "Engineering Building", "Room 1B71", 2, 3, "0", True, "robots"),
    ("Board Game Night", "Board Game Society", "Place Riel", "Upper level lounge", 4, 4, "0", True, "boardgames"),
    ("Repair Café", "Sustainability Club", "Place Riel", "Main atrium", 3, 2, "0", False, None),
    # This week
    ("MCAT Strategy Panel", "Pre-Med Society", "Health Sciences Building", "Room E1130", 22, 1.5, "0", False, "mcat"),
    ("Campus Cleanup", "Sustainability Club", "Murray Library", "Meet at the south steps", 26, 2, "0", True, "cleanup"),
    ("Figure Drawing", "Art Club", "Arts Building", "Room 207", 30, 2, "5", False, "drawing"),
    ("Indoor Ultimate League Signup", "Ultimate Frisbee Club", "Physical Activity Complex", "Main lobby", 46, 2, "0", False, None),
    ("Catan Tournament", "Board Game Society", "Place Riel", "Upper level lounge", 52, 5, "5", True, "catan"),
    ("Arduino 101 Workshop", "Robotics Team", "Physics Building", "Room 103", 70, 2, "10", False, "arduino"),
    # Next week
    ("Suturing Skills Night", "Pre-Med Society", "Health Sciences Building", "Clinical skills lab", 120, 2, "15", False, "suture"),
    ("Thrift Swap", "Sustainability Club", "Education Building", "Main hallway", 145, 4, "0", False, "thrift"),
    ("Robotics Showcase", "Robotics Team", "Engineering Building", "Atrium", 170, 3, "0", True, "showcase"),
    ("Term Gallery Show", "Art Club", "Edwards School of Business", "Ground floor gallery", 196, 3, "0", True, "gallery"),
    ("Ultimate Hat Tournament", "Ultimate Frisbee Club", "Physical Activity Complex", "Field house", 220, 6, "10", True, "hat"),
    ("Law & Order Trivia", "Board Game Society", "College of Law", "Room 150", 240, 2, "0", False, None),
]

INCIDENTS = [
    # (category, building, spot, severity, status, days ago, description)
    ("Maintenance", "Arts Building", "north elevator", "high", "in_progress", 0.1, "North elevator stops between floors 1 and 2. Technician is booked; use the south elevator."),
    ("Maintenance", "Murray Library", "2nd floor east windows", "high", "submitted", 0.2, "Water dripping from the ceiling onto the study tables after last night's rain."),
    ("Safety", "Thorvaldson Building", "tunnel to Engineering", "medium", "submitted", 1, "About six lights are out in the connecting tunnel. Very dark after 6 PM."),
    ("Maintenance", "Place Riel", "east entrance", "low", "resolved", 4, "Bike rack is bent and partly detached from the concrete pad."),
    ("Maintenance", "Thorvaldson Building", "room 271", "medium", "in_progress", 5, "Room stays around 15°C during morning lectures."),
    ("Safety", "Health Sciences Building", "E-wing main doors", "high", "resolved", 9, "Accessibility push button doesn't open the door."),
    ("Hazard to Health", "Place Riel", "food court", "medium", "submitted", 0.5, "Garbage bins overflowing next to the food court seating."),
    ("Other", "Physics Building", "room 103", "low", "submitted", 2, "Projector won't connect to HDMI, lecture had to move."),
    ("Safety", "Physical Activity Complex", "front steps", "high", "submitted", 0.3, "Icy patch on the front steps - two people slipped this morning."),
    ("Hazard to Health", "Agriculture Building", "basement washrooms", "medium", "in_progress", 3, "Strong sewage smell in the basement washrooms."),
    ("Other", "College of Law", "library", "low", "resolved", 12, "Wi-Fi drops every few minutes in the law library."),
    ("Maintenance", "Edwards School of Business", "3rd floor", "low", "submitted", 6, "Water fountain on the 3rd floor isn't working."),
    ("Safety", "Education Building", "west stairwell", "medium", "submitted", 1.5, "Handrail is loose on the west stairwell between floors 2 and 3."),
    ("Hazard to Health", "Geology Building", "lab hallway", "high", "in_progress", 0.8, "Chemical smell in the lab hallway, no signage up."),
    ("Maintenance", "Murray Library", "main entrance", "medium", "resolved", 15, "Automatic door at the main entrance is stuck open."),
    ("Other", "Arts Building", "room 143", "low", "submitted", 7, "Card reader on the classroom door isn't reading student cards."),
    ("Maintenance", "Health Sciences Building", "B-wing", "medium", "submitted", 2.5, "Several ceiling tiles missing in the B-wing hallway."),
    ("Safety", "Place Riel", "bus terminal", "medium", "in_progress", 4.5, "Bus shelter glass panel is cracked."),
]

# Reports still waiting for a moderator (Admin -> Incidents).
PENDING = [
    ("Other", "Physical Activity Complex", "locker room", "low", "Hot water hasn't worked in the men's locker room showers all week."),
    ("Safety", "Thorvaldson Building", "parking lot", "high", "Streetlight out in the Thorvaldson lot, really hard to see at night."),
    ("Maintenance", "Arts Building", "room 241", "medium", "Several desks in room 241 have broken writing surfaces."),
]


async def seed(db: AsyncSession, admin: User | None) -> None:
    # Viewing needs no admin, so don't make the demo wait for one: without an
    # admin, the oldest profile owns the showcase data instead.
    if admin is None:
        admin = await db.scalar(select(User).order_by(User.created_at).limit(1))
        if admin is None:
            print("  showcase: no profiles yet - sign in through the app once, then re-run")
            return
        print(f"  showcase: no admin yet, using {admin.email} as the owner")
    clubs = await _seed_clubs(db, admin)
    await _seed_events(db, admin, clubs)
    await _seed_incidents(db, admin)


async def _seed_clubs(db: AsyncSession, admin: User) -> dict[str, Club]:
    clubs: dict[str, Club] = {}
    for name, category, description, status in CLUBS:
        club = await db.scalar(select(Club).where(Club.name == name))
        if club is None:
            approved = status == "approved"
            club = Club(
                name=name,
                category=category,
                description=description,
                status=status,
                requested_by=admin.id,
                reviewed_by=None if status == "pending" else admin.id,
                reviewed_at=None if status == "pending" else datetime.now(UTC),
                ratified_on=date.today() if approved else None,
                rejection_reason="Please merge this with the Board Game Society." if status == "rejected" else None,
            )
            db.add(club)
            await db.flush()
        clubs[name] = club
        await db.execute(
            insert(ClubMember)
            .values(club_id=club.id, user_id=admin.id, role="executive", title="President")
            .on_conflict_do_nothing()
        )

    # Every other real profile joins a few approved clubs, so portfolios and
    # member counts aren't all "1".
    others = (await db.scalars(select(User.id).where(User.id != admin.id))).all()
    approved = [c for c in clubs.values() if c.status == "approved"]
    for i, user_id in enumerate(others):
        for club in approved[i % 2 :: 2]:
            await db.execute(
                insert(ClubMember).values(club_id=club.id, user_id=user_id, role="member").on_conflict_do_nothing()
            )
    return clubs


async def _seed_events(db: AsyncSession, admin: User, clubs: dict[str, Club]) -> None:
    buildings = {b.name: b for b in (await db.scalars(select(Building))).all()}
    now = datetime.now(UTC).replace(second=0, microsecond=0)

    for title, club_name, building_name, room, starts_in, hours, cost, free_food, poster in EVENTS:
        club = clubs[club_name]
        building = buildings.get(building_name)
        start = now + timedelta(hours=starts_in)
        end = start + timedelta(hours=hours)

        event = await db.scalar(select(Event).where(Event.club_id == club.id, Event.title == title))
        if event is not None:
            # Re-time on every run so "live now" / "upcoming" stay true.
            event.start_time, event.end_time, event.status = start, end, "published"
            continue

        db.add(
            Event(
                club_id=club.id,
                organizer_id=admin.id,
                title=title,
                description=f"{title} with the {club.name}. Everyone is welcome - bring a friend!",
                poster_url=_poster(poster) if poster else None,
                start_time=start,
                end_time=end,
                cost=Decimal(cost),
                free_food=free_food,
                free_food_updated_at=now if free_food else None,
                what_to_bring=None,
                location_text=room,
                building_id=building.id if building else None,
                latitude=building.latitude if building else None,
                longitude=building.longitude if building else None,
                status="published",
            )
        )


async def _seed_incidents(db: AsyncSession, admin: User) -> None:
    already = await db.scalar(
        select(func.count()).select_from(IncidentReport).where(IncidentReport.location_text.startswith(TAG))
    )
    if already:
        return

    buildings = {b.name: b for b in (await db.scalars(select(Building))).all()}
    categories = {c.name: c for c in (await db.scalars(select(IncidentCategory))).all()}
    rng = random.Random(3700)
    now = datetime.now(UTC)

    def report(category, building_name, spot, severity, description, days_ago, moderation, resolution):
        building = buildings[building_name]
        return IncidentReport(
            reporter_id=admin.id,
            is_anonymous=rng.random() < 0.25,
            category_id=categories[category].id,
            reported_severity=severity,
            severity=severity,
            description=description,
            occurred_at=now - timedelta(days=days_ago),
            location_text=f"{TAG} {spot}",
            building_id=building.id,
            latitude=building.latitude + rng.uniform(-0.0003, 0.0003),
            longitude=building.longitude + rng.uniform(-0.0005, 0.0005),
            report_type=rng.choice(("form", "quick")),
            moderation_status=moderation,
            resolution_status=resolution,
        )

    for category, building, spot, severity, status, days_ago, description in INCIDENTS:
        db.add(report(category, building, spot, severity, description, days_ago, "approved", status))
    for category, building, spot, severity, description in PENDING:
        db.add(report(category, building, spot, severity, description, rng.uniform(0, 1), "pending", "submitted"))

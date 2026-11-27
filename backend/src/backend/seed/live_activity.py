"""Demo data for the "what's happening now" features. Owner: Mir Shabab Hasnat.

  - "Incident now" / "Activity now" signals, the only thing the dashboard's
    heat map mode shows. Signals stop counting after SIGNAL_TTL (12 h), so
    this part tops itself up: re-running the seed adds a fresh batch whenever
    fewer than SIGNAL_TARGET signals are still live. Nothing is deleted.
  - More approved incident reports spread over most buildings and 60 days,
    for the incidents heat map page (/incidents/heatmap).
  - A few student-posted events with no club (POST /events/student). An
    event that has already ended is moved to start again from now, so the
    map always has some to show.

Signals and reports need real profiles (users.id is a FK to Supabase's
auth.users), so they're spread over the admin and up to 7 other accounts.
"""

import random
from datetime import UTC, datetime, timedelta

from sqlalchemy import func, inspect, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import Building, Event, IncidentCategory, IncidentReport, InstantSignal, User
from backend.services.signals import COOLDOWN, SIGNAL_TTL

# --------------------------------------------------------------- signals

# Below this many live signals, a re-run adds a new batch.
SIGNAL_TARGET = 40

# (building, kind, how many, spread in degrees). Clusters read as real
# hotspots on the heat map instead of an even sprinkle.
SIGNAL_CLUSTERS = [
    # Activity: lunch rush, study crowds, a game at the PAC.
    ("Place Riel", "activity", 14, 0.0004),
    ("Murray Library", "activity", 9, 0.0003),
    ("Physical Activity Complex", "activity", 8, 0.0004),
    ("Arts Building", "activity", 5, 0.0004),
    ("Edwards School of Business", "activity", 3, 0.0003),
    # Incidents: an outage at Engineering, icy steps at Thorvaldson, strays.
    ("Engineering Building", "incident", 8, 0.0003),
    ("Thorvaldson Building", "incident", 6, 0.0002),
    ("Health Sciences Building", "incident", 3, 0.0004),
    ("Agriculture Building", "incident", 2, 0.0004),
]

# --------------------------------------------------------- incident reports

REPORT_TAG = "[demo] heat ·"
# (building, how many): a few clear hotspots, a long tail of quiet buildings.
REPORT_SPREAD = [
    ("Engineering Building", 14),
    ("Place Riel", 12),
    ("Physical Activity Complex", 9),
    ("Health Sciences Building", 8),
    ("Agriculture Building", 6),
    ("Physics Building", 5),
    ("Education Building", 4),
    ("Geology Building", 3),
    ("College of Law", 3),
    ("Edwards School of Business", 2),
]
REPORT_SPOTS = ("main doors", "food court", "stairwell B", "washrooms", "2nd floor lounge", "parking lot", "tunnel entrance")
REPORT_TEXT = {
    "Maintenance": [
        "Automatic door is stuck open and letting cold air in.",
        "Water fountain leaking all over the floor.",
        "Half the lights in the hallway are flickering.",
    ],
    "Hazard to Health": [
        "Bins overflowing, smells really bad.",
        "Someone was sick near the stairs and it hasn't been cleaned.",
    ],
    "Safety": [
        "Sidewalk is a sheet of ice, nobody has salted it.",
        "Loose ceiling panel hanging over the walkway.",
        "Emergency exit sign is out.",
    ],
    "Other": [
        "Printer room has been locked all day.",
        "Very loud alarm going off with no announcement.",
    ],
}

# --------------------------------------------------------- student events

# (title, description, building or None, location text or None,
#  (lat, lng) or None for the building's spot, starts in, hours)
STUDENT_EVENTS = [
    ("Pickup frisbee on the Bowl", "Two teams of five, all levels welcome. Bring a jacket.",
     None, "The Bowl", (52.13030, -106.63420), timedelta(minutes=0), 2),
    ("Leftover pizza from our meeting", "About 6 boxes left, first come first served.",
     "Place Riel", "Main floor, by the stairs", None, timedelta(minutes=0), 1),
    ("CMPT 370 final study group", "Going through past exams together. Grab a seat on the 3rd floor.",
     "Murray Library", "3rd floor, east tables", None, timedelta(hours=3), 3),
    ("Snowball fight", "Meet on the green, teams picked on the spot.",
     None, None, (52.13190, -106.63640), timedelta(days=1), 1),
]


async def seed(db: AsyncSession, admin: User | None) -> None:
    if admin is None:
        print("  live_activity: no admin profile, skipping")
        return
    users = [admin.id, *(
        await db.scalars(select(User.id).where(User.id != admin.id).order_by(User.created_at).limit(7))
    ).all()]
    buildings = {b.name: b for b in (await db.scalars(select(Building))).all()}
    if not buildings:
        print("  live_activity: no buildings, skipping")
        return

    await _seed_signals(db, users, buildings)
    await _seed_reports(db, users, buildings)
    await _seed_student_events(db, users, buildings)


async def _seed_signals(db: AsyncSession, users: list, buildings: dict[str, Building]) -> None:
    now = datetime.now(UTC)
    live = await db.scalar(
        select(func.count()).select_from(InstantSignal).where(InstantSignal.created_at > now - SIGNAL_TTL)
    )
    if live >= SIGNAL_TARGET:
        return

    rng = random.Random()  # fresh every run: a new batch should look different
    added = 0
    for name, kind, count, spread in SIGNAL_CLUSTERS:
        building = buildings.get(name)
        if building is None:
            continue
        for _ in range(count):
            # Newer signals are more common (like real taps), but never inside
            # the cooldown, so the seeded accounts can still tap straight away.
            age = COOLDOWN + timedelta(minutes=5) + (SIGNAL_TTL - COOLDOWN - timedelta(minutes=10)) * rng.random() ** 2
            db.add(
                InstantSignal(
                    kind=kind,
                    user_id=rng.choice(users),
                    latitude=building.latitude + rng.uniform(-spread, spread),
                    longitude=building.longitude + rng.uniform(-spread, spread) * 1.6,
                    building_id=building.id,
                    created_at=now - age,
                )
            )
            added += 1
    print(f"  live_activity: {live} live signals, added {added}")


async def _seed_reports(db: AsyncSession, users: list, buildings: dict[str, Building]) -> None:
    existing = await db.scalar(
        select(func.count()).select_from(IncidentReport).where(IncidentReport.location_text.startswith(REPORT_TAG))
    )
    if existing:
        return
    categories = {c.name: c for c in (await db.scalars(select(IncidentCategory))).all()}
    if not categories:
        print("  live_activity: no incident categories, skipping reports")
        return

    rng = random.Random(2026)
    now = datetime.now(UTC)
    for name, count in REPORT_SPREAD:
        building = buildings.get(name)
        if building is None:
            continue
        for i in range(count):
            category = rng.choice([c for c in REPORT_TEXT if c in categories])
            severity = rng.choices(("low", "medium", "high"), weights=(4, 4, 2))[0]
            db.add(
                IncidentReport(
                    reporter_id=users[i % len(users)],
                    is_anonymous=rng.random() < 0.25,
                    category_id=categories[category].id,
                    reported_severity=severity,
                    severity=severity,
                    description=rng.choice(REPORT_TEXT[category]),
                    occurred_at=now - timedelta(days=rng.uniform(0, 60)),
                    location_text=f"{REPORT_TAG} {rng.choice(REPORT_SPOTS)}",
                    building_id=building.id,
                    latitude=building.latitude + rng.uniform(-0.0005, 0.0005),
                    longitude=building.longitude + rng.uniform(-0.0008, 0.0008),
                    report_type=rng.choice(("form", "form", "quick")),
                    moderation_status="approved",
                )
            )


async def _club_id_nullable(db: AsyncSession) -> bool:
    columns = await db.run_sync(lambda s: inspect(s.connection()).get_columns("events"))
    return next(c["nullable"] for c in columns if c["name"] == "club_id")


async def _seed_student_events(db: AsyncSession, users: list, buildings: dict[str, Building]) -> None:
    if not await _club_id_nullable(db):
        print("  live_activity: events.club_id is still NOT NULL - run "
              "sql/2026-11-26-shabab-student-events.sql, then re-run to add student events")
        return

    now = datetime.now(UTC)
    for i, (title, description, building_name, location_text, spot, starts_in, hours) in enumerate(STUDENT_EVENTS):
        building = buildings.get(building_name) if building_name else None
        lat, lng = spot if spot else (building.latitude, building.longitude) if building else (None, None)
        if lat is None:
            continue
        start = now + starts_in
        end = start + timedelta(hours=hours)

        event = await db.scalar(select(Event).where(Event.club_id.is_(None), Event.title == title))
        if event is not None:
            ended_at = event.end_time if event.end_time.tzinfo else event.end_time.replace(tzinfo=UTC)
            if ended_at <= now:  # ended: bring it back
                event.start_time, event.end_time = start, end
            continue
        db.add(
            Event(
                club_id=None,
                organizer_id=users[i % len(users)],
                title=title,
                description=description,
                start_time=start,
                end_time=end,
                location_text=location_text or (building.name if building else "Pinned on the map"),
                building_id=building.id if building else None,
                latitude=lat,
                longitude=lng,
                status="published",
            )
        )

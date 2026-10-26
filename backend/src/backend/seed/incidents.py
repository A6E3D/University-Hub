"""Owner: Mir Shabab Hasnat (see docs/team-plan.md §3.3)."""

import random
from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import Building, IncidentCategory, IncidentReport, User

CATEGORIES = [
    # (name, is_dangerous)
    ("Maintenance", False),
    ("Hazard to Health", False),
    ("Safety", True),
    ("Other", False),
]

# Every demo report's location_text starts with this, so they're easy to spot
# (docs/team-plan.md §3.4.6) and the seed can tell it already ran.
DEMO_TAG = "[demo]"

# AT-2.2A setup: ~30 approved reports spread over 3 buildings and 30 days.
DEMO_COUNT = 30
DEMO_BUILDINGS = ("Thorvaldson Building", "Arts Building", "Murray Library")
DEMO_SPOTS = ("main entrance", "2nd floor hallway", "east stairwell", "basement", "washrooms", "loading dock")
# AT-2.3A setup: one building with 25 reports from one account and 1 report
# each from five others -> "30 reports from 6 unique reporters".
AT_23A_BUILDING = "Engineering Building"
AT_23A_REPEAT_COUNT = 25
AT_23A_OTHER_REPORTERS = 5

DEMO_DESCRIPTIONS = {
    "Maintenance": [
        "Ceiling tile is leaking water onto the floor.",
        "Elevator has been stuck on the ground floor all day.",
        "Several lights are out and the hallway is very dark.",
    ],
    "Hazard to Health": [
        "Strong mould smell coming from the vents.",
        "Garbage overflowing and attracting pests.",
        "Spilled chemicals near the sinks, no signage.",
    ],
    "Safety": [
        "Fire exit door is blocked by furniture.",
        "Icy patch right outside the doors, people slipping.",
        "Broken railing on the stairs.",
    ],
    "Other": [
        "Door access card reader isn't working.",
        "Wi-Fi has been down in this area since morning.",
        "Vending machine is sparking when used.",
    ],
}


async def seed(db: AsyncSession, admin: User | None) -> None:
    for name, is_dangerous in CATEGORIES:
        stmt = insert(IncidentCategory).values(name=name, is_dangerous=is_dangerous)
        await db.execute(
            stmt.on_conflict_do_update(
                index_elements=[IncidentCategory.name], set_={"is_dangerous": is_dangerous}
            )
        )
    await _seed_demo_reports(db, admin)
    await _seed_unique_reporters_scenario(db, admin)


async def _seed_demo_reports(db: AsyncSession, admin: User | None) -> None:
    if admin is None:
        print("  incidents: no admin profile, skipping demo reports")
        return

    existing = await db.scalar(
        select(func.count()).select_from(IncidentReport).where(IncidentReport.location_text.startswith(DEMO_TAG))
    )
    if existing:
        return

    buildings = list(
        (await db.scalars(select(Building).where(Building.name.in_(DEMO_BUILDINGS)).order_by(Building.name))).all()
    )
    if not buildings:
        print("  incidents: demo buildings missing, skipping demo reports")
        return
    categories = {c.name: c for c in (await db.scalars(select(IncidentCategory))).all()}

    # The admin plus up to 5 other real profiles (reporter_id is a FK to users).
    others = list(
        (await db.scalars(select(User.id).where(User.id != admin.id).order_by(User.created_at).limit(5))).all()
    )
    reporters = [admin.id, *others]
    if not others:
        print("  incidents: only one profile exists, all demo reports are attributed to the admin")

    rng = random.Random(370)  # deterministic demo data
    now = datetime.now(UTC)
    for i in range(DEMO_COUNT):
        building = buildings[i % len(buildings)]
        category_name = rng.choice(list(DEMO_DESCRIPTIONS))
        severity = rng.choices(("low", "medium", "high"), weights=(4, 4, 2))[0]
        db.add(
            IncidentReport(
                reporter_id=reporters[i % len(reporters)],
                is_anonymous=rng.random() < 0.2,
                category_id=categories[category_name].id,
                reported_severity=severity,
                severity=severity,
                description=rng.choice(DEMO_DESCRIPTIONS[category_name]),
                occurred_at=now - timedelta(days=rng.uniform(0, 30)),
                location_text=f"{DEMO_TAG} {rng.choice(DEMO_SPOTS)}",
                building_id=building.id,
                # Scatter around the building so the heat map has some spread.
                latitude=building.latitude + rng.uniform(-0.0004, 0.0004),
                longitude=building.longitude + rng.uniform(-0.0006, 0.0006),
                report_type="form",
                moderation_status="approved",
            )
        )


async def _seed_unique_reporters_scenario(db: AsyncSession, admin: User | None) -> None:
    if admin is None:
        return
    building = await db.scalar(select(Building).where(Building.name == AT_23A_BUILDING))
    if building is None:
        print(f"  incidents: {AT_23A_BUILDING} missing, skipping the AT-2.3A scenario")
        return
    existing = await db.scalar(
        select(func.count())
        .select_from(IncidentReport)
        .where(IncidentReport.building_id == building.id, IncidentReport.location_text.startswith(DEMO_TAG))
    )
    if existing:
        return

    others = list(
        (
            await db.scalars(
                select(User.id).where(User.id != admin.id).order_by(User.created_at).limit(AT_23A_OTHER_REPORTERS)
            )
        ).all()
    )
    if len(others) < AT_23A_OTHER_REPORTERS:
        print(
            f"  incidents: AT-2.3A scenario needs {AT_23A_OTHER_REPORTERS + 1} profiles, found {len(others) + 1} - "
            f"sign in with {AT_23A_OTHER_REPORTERS - len(others)} more account(s) and re-run"
        )
        return

    category = await db.scalar(select(IncidentCategory).where(IncidentCategory.name == "Maintenance"))
    rng = random.Random(23)
    now = datetime.now(UTC)
    for reporter_id in [admin.id] * AT_23A_REPEAT_COUNT + others:
        db.add(
            IncidentReport(
                reporter_id=reporter_id,
                is_anonymous=False,
                category_id=category.id,
                reported_severity="medium",
                severity="medium",
                description="Broken heating in the lecture hall, it's freezing.",
                occurred_at=now - timedelta(days=rng.uniform(0, 14)),
                location_text=f"{DEMO_TAG} lecture hall",
                building_id=building.id,
                latitude=building.latitude + rng.uniform(-0.0003, 0.0003),
                longitude=building.longitude + rng.uniform(-0.0004, 0.0004),
                report_type="form",
                moderation_status="approved",
            )
        )

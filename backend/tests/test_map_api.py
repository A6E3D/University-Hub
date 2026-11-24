"""Endpoint tests for the campus map pins (US-4.1A, US-4.2A).

qa-plan §5.2: IT-B10 to IT-B14. Runs against an in-memory SQLite database with
`get_db` and `get_current_user` overridden, so no Supabase project is needed.
Owner: Borhan Uddin.
"""

import os
import uuid
from datetime import UTC, datetime, timedelta

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event as sa_event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite://")
os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")

from backend.auth import AuthenticatedUser, get_current_user  # noqa: E402
from backend.backend_api import app  # noqa: E402
from backend.db_helper import get_db  # noqa: E402
from backend.models import Base, Building, Club, ClubMember, Event, User, app_tables  # noqa: E402

pytestmark = pytest.mark.asyncio

CLUB_A, CLUB_B, BUILDING = 100, 101, 1
BUILDING_LAT, BUILDING_LNG = 52.1295, -106.6335


def make_user(name: str, role: str = "user") -> User:
    return User(id=uuid.uuid4(), email=f"{name.lower()}@usask.ca", full_name=name, role=role)


def _utc_times(target, *_args) -> None:
    """SQLite drops the timezone that Postgres timestamptz keeps; put UTC back
    so loaded events compare like they do in production."""
    for attr in ("start_time", "end_time"):
        value = target.__dict__.get(attr)
        if value is not None and value.tzinfo is None:
            target.__dict__[attr] = value.replace(tzinfo=UTC)


@pytest_asyncio.fixture
async def env():
    engine = create_async_engine(
        "sqlite+aiosqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    async with engine.begin() as conn:
        await conn.run_sync(lambda c: Base.metadata.create_all(c, tables=app_tables()))
    maker = async_sessionmaker(engine, expire_on_commit=False)
    sa_event.listen(Event, "load", _utc_times)
    sa_event.listen(Event, "refresh", _utc_times)

    student = make_user("Sam")       # normal user, no club
    exec_a = make_user("Alex")       # executive of approved Club A
    exec_b = make_user("Blair")      # executive of approved Club B
    async with maker() as s:
        s.add_all([student, exec_a, exec_b])
        await s.flush()
        s.add(Building(id=BUILDING, name="Thorvaldson", code="THORV",
                       latitude=BUILDING_LAT, longitude=BUILDING_LNG))
        s.add(Club(id=CLUB_A, name="Chess Club", description="Pawns", category="Social",
                   status="approved", requested_by=exec_a.id))
        s.add(Club(id=CLUB_B, name="Board Game Club", description="Dice", category="Social",
                   status="approved", requested_by=exec_b.id))
        s.add(ClubMember(club_id=CLUB_A, user_id=exec_a.id, role="executive", title="President"))
        s.add(ClubMember(club_id=CLUB_B, user_id=exec_b.id, role="executive", title="President"))
        await s.commit()

    current = {"user": student}

    async def override_db():
        async with maker() as session:
            yield session

    async def override_user():
        return AuthenticatedUser(id=current["user"].id, email=current["user"].email)

    async def add_events(*events: Event) -> None:
        async with maker() as s:
            s.add_all(events)
            await s.commit()

    def make_event(eid: int, *, club_id: int = CLUB_A, status: str = "published",
                   start: timedelta = timedelta(days=2), length: timedelta = timedelta(hours=2),
                   building_id: int | None = BUILDING, lat: float | None = None,
                   lng: float | None = None) -> Event:
        start_time = datetime.now(UTC) + start
        return Event(id=eid, club_id=club_id, organizer_id=exec_a.id, title=f"Event {eid}",
                     description="d", start_time=start_time, end_time=start_time + length,
                     location_text="Room 1", building_id=building_id, latitude=lat, longitude=lng,
                     status=status, cost=0, free_food=False)

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = override_user
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        yield {"client": client, "as": lambda u: current.__setitem__("user", u),
               "add": add_events, "event": make_event,
               "users": dict(student=student, exec_a=exec_a, exec_b=exec_b)}
    app.dependency_overrides.clear()
    sa_event.remove(Event, "load", _utc_times)
    sa_event.remove(Event, "refresh", _utc_times)
    await engine.dispose()


async def test_it_b10_map_events_fall_back_to_building_coordinates(env):
    e = env["event"]
    await env["add"](
        e(1, building_id=None, lat=52.1300, lng=-106.6400),  # own pin
        e(2, start=timedelta(days=3)),                        # building only
        e(3, start=timedelta(days=4), building_id=None),      # nowhere to put it
    )
    r = await env["client"].get("/map/events")
    assert r.status_code == 200, r.text
    pins = {p["id"]: (p["latitude"], p["longitude"]) for p in r.json()}
    assert pins == {1: (52.1300, -106.6400), 2: (BUILDING_LAT, BUILDING_LNG)}


async def test_it_b11_map_shows_only_published_upcoming_events(env):
    e = env["event"]
    await env["add"](
        e(1, status="draft"),
        e(2, status="cancelled"),
        e(3, start=-timedelta(days=3)),  # ended
        e(4),                            # published, in the future
    )
    r = await env["client"].get("/map/events")
    assert r.status_code == 200, r.text
    assert [p["id"] for p in r.json()] == [4]


async def test_it_b12_date_window_uses_overlap(env):
    e = env["event"]
    await env["add"](
        e(1, start=-timedelta(hours=1), length=timedelta(hours=4)),  # started before `from`, still on
        e(2, start=timedelta(days=5)),                               # starts after `to`
    )
    now = datetime.now(UTC)
    params = {"from": now.isoformat(), "to": (now + timedelta(days=1)).isoformat()}
    r = await env["client"].get("/map/events", params=params)
    assert r.status_code == 200, r.text
    assert [p["id"] for p in r.json()] == [1]
    assert r.json()[0]["is_happening_now"] is True


async def test_it_b13_to_equal_to_from_is_422(env):
    x = "2026-10-20T12:00:00+00:00"
    r = await env["client"].get("/map/events", params={"from": x, "to": x})
    assert r.status_code == 422
    assert r.json()["detail"] == "'to' must be after 'from'"


async def test_it_b14_can_manage_only_for_the_clubs_executive(env):
    await env["add"](env["event"](1, club_id=CLUB_A))
    c = env["client"]

    env["as"](env["users"]["exec_a"])
    assert [p["can_manage"] for p in (await c.get("/map/events")).json()] == [True]

    env["as"](env["users"]["student"])
    assert [p["can_manage"] for p in (await c.get("/map/events")).json()] == [False]

    env["as"](env["users"]["exec_b"])
    assert [p["can_manage"] for p in (await c.get("/map/events")).json()] == [False]

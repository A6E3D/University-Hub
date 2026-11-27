"""Unit and endpoint tests for events (US-1.1A, US-1.2A, event management).

qa-plan §5.2: UT-B1 to UT-B9 and IT-B1 to IT-B9. Endpoint tests run against an
in-memory SQLite database with `get_db` and `get_current_user` overridden, so no
Supabase project is needed. Owner: Borhan Uddin.
"""

import os
import uuid
from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from pydantic import ValidationError
from sqlalchemy import event as sa_event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite://")
os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")

from backend.api_types.events import EventWrite  # noqa: E402
from backend.auth import AuthenticatedUser, get_current_user  # noqa: E402
from backend.backend_api import app  # noqa: E402
from backend.db_helper import get_db  # noqa: E402
from backend.models import Base, Building, Club, ClubMember, Event, User, app_tables  # noqa: E402
from backend.services.events import _escape_like, is_free, is_happening_now  # noqa: E402

# Fixed clock for the unit tests (qa-plan §3.4).
NOW = datetime(2026, 10, 20, 12, 0, tzinfo=UTC)

CLUB_A, CLUB_B, BUILDING = 100, 101, 1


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
        s.add(Building(id=BUILDING, name="Thorvaldson", code="THORV", latitude=52.1295, longitude=-106.6335))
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

    def make_event(eid: int, *, club_id: int = CLUB_A, title: str | None = None, status: str = "published",
                   start: timedelta = timedelta(days=2), length: timedelta = timedelta(hours=2),
                   cost: float = 0) -> Event:
        start_time = datetime.now(UTC) + start
        return Event(id=eid, club_id=club_id, organizer_id=exec_a.id, title=title or f"Event {eid}",
                     description="d", start_time=start_time, end_time=start_time + length,
                     location_text="Room 1", building_id=BUILDING, status=status,
                     cost=Decimal(str(cost)), free_food=False)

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


def write_body(**over) -> dict:
    start = datetime.now(UTC) + timedelta(days=3)
    base = {"club_id": CLUB_A, "title": "Chess Night", "description": "Bring a friend",
            "start_time": start.isoformat(), "end_time": (start + timedelta(hours=2)).isoformat(),
            "cost": 0, "location_text": "Thorvaldson 105", "building_id": BUILDING}
    base.update(over)
    return base


def model_body(**over) -> dict:
    """An EventWrite body on the fixed clock, for the unit tests."""
    base = {"club_id": CLUB_A, "title": "Chess Night", "description": "Bring a friend",
            "start_time": NOW, "end_time": NOW + timedelta(hours=2), "location_text": "Thorv 105"}
    base.update(over)
    return base


def error_for(exc: ValidationError, field: str) -> dict:
    errors = [e for e in exc.errors() if e["loc"] == (field,)]
    assert errors, f"no error on {field}: {exc.errors()}"
    return errors[0]


# ---------------------------------------------------------------- unit tests


@pytest.mark.parametrize("cost", [0, Decimal("0.00"), None])
def test_ut_b1_is_free_for_zero_or_missing_cost(cost):
    assert is_free(cost) is True


@pytest.mark.parametrize("cost", [Decimal("0.01"), 25])
def test_ut_b2_is_free_false_for_any_positive_cost(cost):
    assert is_free(cost) is False


def test_ut_b3_is_happening_now_inside_the_event():
    assert is_happening_now(NOW - timedelta(minutes=30), NOW + timedelta(hours=1), NOW) is True


def test_ut_b4_is_happening_now_boundaries():
    # Starts exactly now: already happening. Ends exactly now: over.
    assert is_happening_now(NOW, NOW + timedelta(hours=1), NOW) is True
    assert is_happening_now(NOW - timedelta(hours=1), NOW, NOW) is False


def test_ut_b5_event_write_rejects_end_equal_to_start():
    with pytest.raises(ValidationError) as exc:
        EventWrite(**model_body(end_time=NOW))
    assert "End time must be after the start time" in error_for(exc.value, "end_time")["msg"]


def test_ut_b6_event_write_rejects_negative_cost():
    with pytest.raises(ValidationError) as exc:
        EventWrite(**model_body(cost=-5))
    error_for(exc.value, "cost")


def test_ut_b7_event_write_rejects_blank_title():
    with pytest.raises(ValidationError) as exc:
        EventWrite(**model_body(title="   "))
    error_for(exc.value, "title")


def test_ut_b8_event_write_rejects_non_web_poster_url():
    with pytest.raises(ValidationError) as exc:
        EventWrite(**model_body(poster_url="ftp://x"))
    assert "Poster URL must start with http:// or https://" in error_for(exc.value, "poster_url")["msg"]


def test_ut_b9_escape_like_escapes_wildcards():
    assert _escape_like("50%_off") == r"50\%\_off"


# --------------------------------------------------------- integration tests


@pytest.mark.asyncio
async def test_it_b1_list_shows_only_published_upcoming_events(env):
    e = env["event"]
    await env["add"](
        e(1, title="Published future"),
        e(2, title="Draft", status="draft"),
        e(3, title="Ended", start=-timedelta(days=3)),
        e(4, title="Cancelled", status="cancelled"),
    )
    r = await env["client"].get("/events")
    assert r.status_code == 200, r.text
    assert [ev["id"] for ev in r.json()] == [1]


@pytest.mark.asyncio
async def test_it_b2_cost_filter_free_and_paid(env):
    e = env["event"]
    await env["add"](e(1, cost=0), e(2, cost=0), e(3, cost=0), e(4, cost=5), e(5, cost=12.5))
    c = env["client"]

    free = (await c.get("/events", params={"cost": "free"})).json()
    assert len(free) == 3 and all(ev["is_free"] for ev in free)

    paid = (await c.get("/events", params={"cost": "paid"})).json()
    assert sorted(ev["id"] for ev in paid) == [4, 5]
    assert not any(ev["is_free"] for ev in paid)


@pytest.mark.asyncio
async def test_it_b3_search_is_case_insensitive(env):
    e = env["event"]
    await env["add"](e(1, title="Chess Lessons"), e(2, title="Board Games"))
    r = await env["client"].get("/events", params={"q": "CHESS"})
    assert r.status_code == 200, r.text
    assert [ev["title"] for ev in r.json()] == ["Chess Lessons"]


@pytest.mark.asyncio
async def test_it_b4_draft_is_404_for_a_normal_user(env):
    await env["add"](env["event"](1, status="draft"))
    r = await env["client"].get("/events/1")
    assert r.status_code == 404


@pytest.mark.asyncio
async def test_it_b5_normal_user_cannot_create_event(env):
    r = await env["client"].post("/events", json=write_body())
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_it_b6_executive_creates_a_draft(env):
    env["as"](env["users"]["exec_a"])
    r = await env["client"].post("/events", json=write_body())
    assert r.status_code == 201, r.text
    data = r.json()
    assert data["status"] == "draft" and data["club"]["id"] == CLUB_A and data["can_manage"] is True
    # The pin starts on the chosen building.
    assert (data["latitude"], data["longitude"]) == (52.1295, -106.6335)


@pytest.mark.asyncio
async def test_it_b7_publish_then_cancel(env):
    c = env["client"]
    env["as"](env["users"]["exec_a"])
    event_id = (await c.post("/events", json=write_body())).json()["id"]

    published = await c.post(f"/events/{event_id}/publish")
    assert published.status_code == 200 and published.json()["status"] == "published"
    assert [ev["id"] for ev in (await c.get("/events")).json()] == [event_id]

    cancelled = await c.post(f"/events/{event_id}/cancel")
    assert cancelled.status_code == 200 and cancelled.json()["status"] == "cancelled"
    assert (await c.get("/events")).json() == []


@pytest.mark.asyncio
async def test_it_b8_executive_of_other_club_cannot_edit(env):
    await env["add"](env["event"](1, club_id=CLUB_A))
    env["as"](env["users"]["exec_b"])
    r = await env["client"].put("/events/1", json=write_body(club_id=CLUB_A))
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_it_b9_managed_lists_only_own_club_all_statuses(env):
    e = env["event"]
    await env["add"](
        e(1, club_id=CLUB_A, status="draft"),
        e(2, club_id=CLUB_A, status="published"),
        e(3, club_id=CLUB_A, status="cancelled"),
        e(4, club_id=CLUB_B, status="published"),
    )
    env["as"](env["users"]["exec_a"])
    r = await env["client"].get("/events/managed")
    assert r.status_code == 200, r.text
    got = {ev["id"]: ev["status"] for ev in r.json()}
    assert got == {1: "draft", 2: "published", 3: "cancelled"}


# ------------------------------------------------- student-posted events


def student_body(**over) -> dict:
    start = datetime.now(UTC)
    base = {"title": "Jam session", "description": "Bring a guitar",
            "start_time": start.isoformat(), "end_time": (start + timedelta(hours=1)).isoformat(),
            "latitude": 52.1310, "longitude": -106.6330}
    base.update(over)
    return base


@pytest.mark.asyncio
async def test_student_posts_event_without_a_club(env):
    c = env["client"]
    r = await c.post("/events/student", json=student_body())
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["club"] is None
    assert body["status"] == "published"
    assert body["can_manage"] is False
    assert (body["latitude"], body["longitude"]) == (52.1310, -106.6330)
    assert body["location_text"] == "Pinned on the map"

    # Shows up for everyone, in the list and on the map, at the picked spot.
    listed = (await c.get("/events")).json()
    assert [e["club"] for e in listed if e["id"] == body["id"]] == [None]
    pins = (await c.get("/map/events")).json()
    pin = next(p for p in pins if p["id"] == body["id"])
    assert pin["club"] is None and pin["latitude"] == 52.1310


@pytest.mark.asyncio
async def test_student_event_keeps_pin_but_takes_building_name(env):
    r = await env["client"].post("/events/student", json=student_body(building_id=BUILDING))
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["building_name"] == "Thorvaldson"
    assert body["location_text"] == "Thorvaldson"
    # The hand-picked spot wins over the building's coordinates.
    assert body["latitude"] == 52.1310


@pytest.mark.asyncio
async def test_student_event_cannot_be_managed_by_club_tools(env):
    c = env["client"]
    event_id = (await c.post("/events/student", json=student_body())).json()["id"]
    env["as"](env["users"]["exec_a"])
    assert (await c.post(f"/events/{event_id}/cancel")).status_code == 403


@pytest.mark.asyncio
async def test_admin_can_moderate_a_student_event(env):
    """A student-posted event has no club, so no executive manages it. A
    general admin must still be able to take an inappropriate one down
    (cancel), and put it back (publish), but not edit it."""
    c = env["client"]
    event_id = (await c.post("/events/student", json=student_body())).json()["id"]
    admin = make_user("Ada")
    admin.role = "admin"
    async for s in app.dependency_overrides[get_db]():
        s.add(admin)
        await s.commit()
    env["as"](admin)

    assert (await c.get(f"/events/{event_id}")).json()["can_manage"] is True
    cancelled = await c.post(f"/events/{event_id}/cancel")
    assert cancelled.status_code == 200 and cancelled.json()["status"] == "cancelled"
    assert event_id not in [e["id"] for e in (await c.get("/events")).json()]
    assert (await c.post(f"/events/{event_id}/publish")).json()["status"] == "published"
    edit = await c.put(f"/events/{event_id}", json={
        "club_id": CLUB_A, "title": "Taken over", "description": "d",
        "start_time": datetime.now(UTC).isoformat(),
        "end_time": (datetime.now(UTC) + timedelta(hours=1)).isoformat(),
        "cost": 0, "free_food": False, "location_text": "x"})
    assert edit.status_code == 409


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "over, field",
    [
        ({"latitude": 40.0}, "latitude"),
        ({"longitude": -100.0}, "longitude"),
        ({"title": "  "}, "title"),
        ({"building_id": 999}, "building_id"),
        ({"start_time": (datetime.now(UTC) - timedelta(hours=1)).isoformat()}, "start_time"),
    ],
)
async def test_student_event_rejects_bad_fields(env, over, field):
    r = await env["client"].post("/events/student", json=student_body(**over))
    assert r.status_code == 422
    assert any(e["loc"][-1] == field for e in r.json()["detail"]), r.json()

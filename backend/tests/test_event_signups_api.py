"""Integration tests for Harris's event signup and lifecycle behavior."""

import os
import uuid
from datetime import datetime, timedelta

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite://")
os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")

from backend.auth import AuthenticatedUser, get_current_user  # noqa: E402
from backend.backend_api import app  # noqa: E402
from backend.db_helper import get_db  # noqa: E402
from backend.services import events as event_service  # noqa: E402
from backend.models import (  # noqa: E402
    Base,
    Club,
    ClubMember,
    Event,
    EventSignup,
    User,
    app_tables,
)

pytestmark = pytest.mark.asyncio
NOW = datetime(2026, 10, 20, 12, 0)


def make_user(name: str, role: str = "user") -> User:
    return User(
        id=uuid.uuid4(),
        email=f"{name.lower()}@usask.ca",
        full_name=name,
        role=role,
    )


def make_event(
    event_id: int,
    organizer_id: uuid.UUID,
    start_time: datetime,
    *,
    status: str = "published",
) -> Event:
    return Event(
        id=event_id,
        club_id=100,
        organizer_id=organizer_id,
        title=f"Event {event_id}",
        description=f"Description for event {event_id}",
        start_time=start_time,
        end_time=start_time + timedelta(hours=2),
        location_text="TBD",
        status=status,
        cost=0,
        free_food=False,
    )


@pytest_asyncio.fixture
async def env(monkeypatch):
    monkeypatch.setattr(event_service, "utc_now", lambda: NOW)
    engine = create_async_engine(
        "sqlite+aiosqlite://",
        poolclass=StaticPool,
        connect_args={"check_same_thread": False},
    )
    async with engine.begin() as connection:
        await connection.run_sync(lambda sync: Base.metadata.create_all(sync, tables=app_tables()))
    maker = async_sessionmaker(engine, expire_on_commit=False)

    admin = make_user("Admin", role="admin")
    executive = make_user("Executive")
    student = make_user("Student")
    outsider = make_user("Outsider")
    async with maker() as session:
        session.add_all([admin, executive, student, outsider])
        await session.flush()
        session.add(
            Club(
                id=100,
                name="Chess Club",
                description="Campus chess community",
                category="Academic",
                status="approved",
                requested_by=executive.id,
            )
        )
        session.add(
            ClubMember(
                club_id=100,
                user_id=executive.id,
                role="executive",
                title="President",
            )
        )
        session.add_all(
            [
                make_event(1, executive.id, NOW + timedelta(days=3)),
                make_event(2, executive.id, NOW + timedelta(days=4), status="draft"),
                make_event(3, executive.id, NOW + timedelta(days=2), status="cancelled"),
                make_event(4, executive.id, NOW - timedelta(days=3)),
            ]
        )
        session.add_all(
            [
                EventSignup(event_id=3, user_id=student.id),
                EventSignup(event_id=4, user_id=student.id),
            ]
        )
        await session.commit()

    current = {"user": student}

    async def override_db():
        async with maker() as session:
            yield session

    async def override_user():
        return AuthenticatedUser(id=current["user"].id, email=current["user"].email)

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = override_user
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
    ) as client:
        yield {
            "client": client,
            "as": lambda user: current.__setitem__("user", user),
            "users": {
                "admin": admin,
                "executive": executive,
                "student": student,
                "outsider": outsider,
            },
        }

    app.dependency_overrides.clear()
    await engine.dispose()


async def test_it_h10_signup_published_future_event_and_read_back(env):
    client = env["client"]
    signed_up = await client.post("/events/1/signup")
    assert signed_up.status_code == 200, signed_up.text
    assert signed_up.json()["attendee_count"] == 1
    assert (await client.get("/events/1/signup")).json() is True


async def test_it_h11_repeated_signup_is_idempotent(env):
    client = env["client"]
    first = await client.post("/events/1/signup")
    second = await client.post("/events/1/signup")
    assert first.status_code == second.status_code == 200
    assert first.json()["attendee_count"] == second.json()["attendee_count"] == 1


async def test_it_h12_signup_rejects_unavailable_events(env):
    client = env["client"]
    draft = await client.post("/events/2/signup")
    cancelled = await client.post("/events/3/signup")
    ended = await client.post("/events/4/signup")
    assert draft.status_code == 404
    assert cancelled.status_code == 409
    assert cancelled.json()["detail"] == "This event has been cancelled"
    assert ended.status_code == 409
    assert ended.json()["detail"] == "This event has already ended"


async def test_it_h13_my_events_include_upcoming_ended_and_cancelled_newest_first(env):
    assert (await env["client"].post("/events/1/signup")).status_code == 200
    response = await env["client"].get("/events/mine")
    assert response.status_code == 200, response.text
    assert [event["id"] for event in response.json()] == [1, 3, 4]


async def test_it_h14_ended_event_cannot_be_edited(env):
    env["as"](env["users"]["executive"])
    ended = await env["client"].get("/events/4")
    assert ended.status_code == 200
    body = ended.json()
    update = await env["client"].put(
        "/events/4",
        json={
            "club_id": body["club"]["id"],
            "title": body["title"],
            "description": body["description"],
            "start_time": body["start_time"],
            "end_time": body["end_time"],
            "cost": body["cost"],
            "poster_url": body["poster_url"],
            "free_food": body["free_food"],
            "what_to_bring": body["what_to_bring"],
            "location_text": body["location_text"],
            "building_id": body["building_id"],
        },
    )
    assert update.status_code == 409
    assert "can no longer be edited" in update.json()["detail"]


async def test_it_h15_cancelled_event_visibility_depends_on_role_or_signup(env):
    client, users = env["client"], env["users"]
    assert (await client.get("/events/3")).status_code == 200

    env["as"](users["outsider"])
    assert (await client.get("/events/3")).status_code == 404

    env["as"](users["executive"])
    assert (await client.get("/events/3")).status_code == 200

"""Integration tests for Harris's club portfolio, membership and roles."""

import os
import uuid
from datetime import datetime, timedelta, timezone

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
from backend.models import Base, Club, ClubMember, Event, User, app_tables  # noqa: E402

pytestmark = pytest.mark.asyncio


def make_user(name: str, role: str = "user") -> User:
    return User(
        id=uuid.uuid4(),
        email=f"{name.lower().replace(' ', '')}@usask.ca",
        full_name=name,
        role=role,
    )


def make_event(
    event_id: int,
    club_id: int,
    organizer_id: uuid.UUID,
    start_time: datetime,
    *,
    status: str = "published",
) -> Event:
    return Event(
        id=event_id,
        club_id=club_id,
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
async def env():
    engine = create_async_engine(
        "sqlite+aiosqlite://",
        poolclass=StaticPool,
        connect_args={"check_same_thread": False},
    )
    async with engine.begin() as connection:
        await connection.run_sync(lambda sync: Base.metadata.create_all(sync, tables=app_tables()))
    maker = async_sessionmaker(engine, expire_on_commit=False)

    admin = make_user("Admin", role="admin")
    student = make_user("Student")
    outsider = make_user("Outsider")
    requester = make_user("Requester")
    executives = [make_user(f"Executive {number}") for number in range(1, 4)]
    members = [make_user(f"Member {number}") for number in range(1, 5)]
    users = [admin, student, outsider, requester, *executives, *members]

    async with maker() as session:
        session.add_all(users)
        await session.flush()
        session.add_all(
            [
                Club(
                    id=100,
                    name="Chess Club",
                    description="Campus chess community",
                    category="Academic",
                    status="approved",
                    requested_by=executives[0].id,
                ),
                Club(
                    id=101,
                    name="Pending Club",
                    description="Awaiting review",
                    category="Social",
                    status="pending",
                    requested_by=requester.id,
                ),
            ]
        )
        for index, executive in enumerate(executives, start=1):
            session.add(
                ClubMember(
                    club_id=100,
                    user_id=executive.id,
                    role="executive",
                    title=f"Executive {index}",
                )
            )
        for member in members:
            session.add(ClubMember(club_id=100, user_id=member.id, role="member"))

        now = datetime.now(timezone.utc)
        future_starts = [now + timedelta(days=3), now + timedelta(days=7)]
        past_starts = [now - timedelta(days=number) for number in range(1, 6)]
        events = [
            make_event(1, 100, executives[0].id, future_starts[0]),
            make_event(2, 100, executives[0].id, future_starts[1]),
            *[
                make_event(10 + index, 100, executives[0].id, start)
                for index, start in enumerate(past_starts)
            ],
            make_event(20, 100, executives[0].id, now + timedelta(days=10), status="draft"),
        ]
        session.add_all(events)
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
                "student": student,
                "outsider": outsider,
                "requester": requester,
                "executives": executives,
                "members": members,
            },
        }

    app.dependency_overrides.clear()
    await engine.dispose()


async def test_it_h1_approved_club_lists_three_executives(env):
    response = await env["client"].get("/clubs/100")
    assert response.status_code == 200, response.text
    data = response.json()
    assert len(data["executives"]) == 3
    assert {executive["title"] for executive in data["executives"]} == {
        "Executive 1",
        "Executive 2",
        "Executive 3",
    }


async def test_it_h2_pending_club_is_hidden_from_normal_user(env):
    assert (await env["client"].get("/clubs/101")).status_code == 404


async def test_it_h3_requester_and_admin_can_view_pending_club(env):
    client, users = env["client"], env["users"]
    env["as"](users["requester"])
    assert (await client.get("/clubs/101")).status_code == 200
    env["as"](users["admin"])
    assert (await client.get("/clubs/101")).status_code == 200


async def test_it_h4_member_count_includes_executives(env):
    data = (await env["client"].get("/clubs/100")).json()
    assert data["member_count"] == 7
    # Followers are counted but never listed by name (club-page-decisions.md).
    assert len(data["members"]) == 3
    assert {member["role"] for member in data["members"]} == {"executive"}


async def test_it_h5_portfolio_splits_and_sorts_published_events(env):
    data = (await env["client"].get("/clubs/100")).json()
    assert [event["id"] for event in data["upcoming_events"]] == [1, 2]
    assert [event["id"] for event in data["past_events"]] == [10, 11, 12, 13, 14]
    assert 20 not in {
        *[event["id"] for event in data["upcoming_events"]],
        *[event["id"] for event in data["past_events"]],
    }


async def test_it_h6_missing_club_returns_404(env):
    assert (await env["client"].get("/clubs/9999")).status_code == 404


async def test_it_h7_join_club_success_and_failures(env):
    client, users = env["client"], env["users"]
    env["as"](users["outsider"])
    joined = await client.post("/clubs/100/join")
    assert joined.status_code == 201, joined.text
    assert joined.json()["member_count"] == 8
    duplicate = await client.post("/clubs/100/join")
    assert duplicate.status_code == 409
    assert duplicate.json()["detail"] == "Already a member"
    assert (await client.post("/clubs/101/join")).status_code == 404


async def test_it_h8_leave_club_success_and_failures(env):
    client, users = env["client"], env["users"]
    env["as"](users["members"][0])
    left = await client.delete("/clubs/100/join")
    assert left.status_code == 200
    assert left.json()["member_count"] == 6

    env["as"](users["executives"][0])
    executive = await client.delete("/clubs/100/join")
    assert executive.status_code == 400
    assert "Executives cannot leave" in executive.json()["detail"]

    env["as"](users["outsider"])
    absent = await client.delete("/clubs/100/join")
    assert absent.status_code == 409
    assert absent.json()["detail"] == "Not a member"


async def test_it_h9_only_admin_can_remove_non_executive_members(env):
    client, users = env["client"], env["users"]
    member_id = users["members"][0].id
    removed = await client.delete(f"/clubs/100/members/{member_id}")
    assert removed.status_code == 403

    env["as"](users["admin"])
    removed = await client.delete(f"/clubs/100/members/{member_id}")
    assert removed.status_code == 200
    assert removed.json()["member_count"] == 6

    executive = await client.delete(f"/clubs/100/members/{users['executives'][0].id}")
    assert executive.status_code == 400

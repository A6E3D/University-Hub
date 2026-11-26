"""Profile page (/users/me/page). Owner: Muhammad Abeed Hassan.

Same setup as the other API tests: in-memory SQLite, get_db and
get_current_user overridden, env["as"](user) switches the caller.
"""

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
from backend.models import Base, Club, ClubMember, Event, EventSignup, User, app_tables  # noqa: E402
from backend.models.club import ClubMedia  # noqa: E402
from backend.services.club_page import storage_prefix  # noqa: E402

pytestmark = pytest.mark.asyncio
PHOTO = "https://images.example.com/p.jpg"


def user(name: str) -> User:
    return User(id=uuid.uuid4(), email=f"{name}@usask.ca", full_name=name.title(), role="user")


def event(eid: int, club_id: int, owner: uuid.UUID, start: datetime, status: str = "published") -> Event:
    return Event(id=eid, club_id=club_id, organizer_id=owner, title=f"Event {eid}", description="d",
                 start_time=start, end_time=start + timedelta(hours=2), location_text=f"Room {eid}",
                 status=status, cost=0, free_food=False)


@pytest_asyncio.fixture
async def env():
    engine = create_async_engine("sqlite+aiosqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    async with engine.begin() as conn:
        await conn.run_sync(lambda sync: Base.metadata.create_all(sync, tables=app_tables()))
    maker = async_sessionmaker(engine, expire_on_commit=False)
    me, exec_, other, social = user("me"), user("exec"), user("other"), user("social")
    social.interests = ["Social"]
    now = datetime.now(timezone.utc)
    async with maker() as s:
        s.add_all([me, exec_, other, social])
        await s.flush()
        s.add_all([
            Club(id=1, name="Chess", description="c", category="Social", status="approved", requested_by=exec_.id),
            Club(id=2, name="Robots", description="r", category="Technology", status="approved", requested_by=exec_.id),
            Club(id=3, name="Hidden", description="h", category="Other", status="pending", requested_by=exec_.id),
        ])
        await s.flush()
        s.add_all([
            ClubMember(club_id=1, user_id=exec_.id, role="executive"),
            ClubMember(club_id=2, user_id=exec_.id, role="executive"),
            ClubMember(club_id=1, user_id=me.id, role="member"),  # I follow Chess only
            event(1, 1, exec_.id, now + timedelta(days=1)),  # followed club, upcoming
            event(2, 1, exec_.id, now - timedelta(minutes=30)),  # followed club, live
            event(3, 1, exec_.id, now - timedelta(days=2)),  # followed club, over
            event(4, 1, exec_.id, now + timedelta(days=2), status="cancelled"),
            event(5, 2, exec_.id, now + timedelta(days=3)),  # not followed, but I'm going
            event(6, 2, exec_.id, now + timedelta(days=4)),  # not followed, not going
            ClubMedia(id=10, club_id=1, url=PHOTO, sort_order=0, event_id=3),
            ClubMedia(id=11, club_id=2, url=PHOTO, sort_order=0),
            ClubMedia(id=12, club_id=3, url=PHOTO, sort_order=0),  # pending club
        ])
        await s.flush()
        s.add(EventSignup(event_id=5, user_id=me.id))
        await s.commit()

    current = {"user": me}

    async def override_db():
        async with maker() as session:
            yield session

    async def override_user():
        return AuthenticatedUser(id=current["user"].id, email=current["user"].email)

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = override_user
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield {"client": client, "as": lambda u: current.__setitem__("user", u), "me": me, "other": other, "social": social, "exec": exec_}
    app.dependency_overrides.clear()
    await engine.dispose()


async def test_page_shows_followed_clubs_and_my_events(env):
    data = (await env["client"].get("/users/me/page")).json()
    assert [c["name"] for c in data["following"]] == ["Chess"]
    events = {e["id"]: e for e in data["events"]}
    # Upcoming + live from followed clubs, plus the event I'm going to.
    assert list(events) == [2, 1, 5]  # soonest first (live one started earlier)
    assert events[5]["going"] is True and events[5]["from_followed_club"] is False
    assert events[1]["club"]["name"] == "Chess"


async def test_liked_and_saved_photos_come_and_go(env):
    c = env["client"]
    for mid, club in ((10, 1), (11, 2)):
        await c.post(f"/clubs/{club}/media/{mid}/like")
    await c.post("/clubs/2/media/11/save")
    data = (await c.get("/users/me/page")).json()
    assert [p["id"] for p in data["liked"]] == [11, 10]  # newest like first
    assert data["liked"][1]["event"]["title"] == "Event 3"
    assert data["liked"][0]["club"]["name"] == "Robots" and data["liked"][0]["liked_by_me"] is True
    assert [p["id"] for p in data["saved"]] == [11]

    # Unlike / unsave removes them from the profile.
    await c.delete("/clubs/1/media/10/like")
    await c.delete("/clubs/2/media/11/save")
    data = (await c.get("/users/me/page")).json()
    assert [p["id"] for p in data["liked"]] == [11]
    assert data["saved"] == []


async def test_page_is_private_to_each_user(env):
    c = env["client"]
    await c.post("/clubs/2/media/11/save")
    env["as"](env["other"])
    data = (await c.get("/users/me/page")).json()
    assert (data["following"], data["events"], data["liked"], data["saved"]) == ([], [], [], [])


async def test_your_clubs_only_for_executives(env):
    c = env["client"]
    # A regular student runs no clubs: the section is empty (page hides it).
    assert (await c.get("/users/me/page")).json()["managing"] == []
    # The executive sees their approved clubs A-Z; the pending one is left out.
    env["as"](env["exec"])
    data = (await c.get("/users/me/page")).json()
    assert [club["name"] for club in data["managing"]] == ["Chess", "Robots"]
    assert all(club["is_executive"] for club in data["managing"])
    # And never suggested to them.
    assert not {club["name"] for club in data["suggested"]} & {"Chess", "Robots"}


def own_image(u: User, name: str, folder: str = "avatar") -> str:
    """A file in the user's own folder of the bucket, the only links accepted."""
    return f"{storage_prefix(f'users/{u.id}')}{folder}/{name}"


async def test_update_profile_pictures(env):
    c, me = env["client"], env["me"]
    avatar = own_image(me, "a.png")
    r = await c.patch("/users/me/page", json={"avatar_url": avatar})
    assert r.status_code == 200, r.text
    assert r.json() == {"avatar_url": avatar, "cover_url": None}
    assert (await c.get("/users/me")).json()["avatar_url"] == avatar
    # Partial: sending only the cover keeps the picture; "" clears.
    r = await c.patch("/users/me/page", json={"cover_url": own_image(me, "c.png", "cover")})
    assert r.json()["avatar_url"] == avatar
    assert (await c.patch("/users/me/page", json={"avatar_url": ""})).json()["avatar_url"] is None


@pytest.mark.parametrize(
    "make_body",
    [
        lambda env: {"avatar_url": "http://insecure.example.com/a.png"},
        lambda env: {"cover_url": "javascript:alert(1)"},
        # Outside hosts, someone else's folder and path tricks are refused.
        lambda env: {"avatar_url": "https://img.example.com/a.png"},
        lambda env: {"avatar_url": own_image(env["other"], "a.png")},
        lambda env: {"cover_url": own_image(env["me"], "../../x/cover/c.png", "cover")},
        lambda env: {"cover_url": storage_prefix(f"users/{env['me'].id}")},
    ],
)
async def test_invalid_profile_images_are_422(env, make_body):
    assert (await env["client"].patch("/users/me/page", json=make_body(env))).status_code == 422


async def test_suggested_clubs_follow_my_interests(env):
    c = env["client"]
    # I follow Chess (Social); Robots (Technology) is the only other approved club.
    assert [s["name"] for s in (await c.get("/users/me/page")).json()["suggested"]] == ["Robots"]
    env["as"](env["other"])  # follows nothing, no interests -> popular clubs
    assert {s["name"] for s in (await c.get("/users/me/page")).json()["suggested"]} == {"Chess", "Robots"}

    env["as"](env["social"])  # interested in Social only -> just Chess
    assert [s["name"] for s in (await c.get("/users/me/page")).json()["suggested"]] == ["Chess"]

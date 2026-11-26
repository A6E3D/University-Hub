"""Club page redesign, step 1: follow, executive-only editing, gallery,
directory extensions. Owner: Muhammad Abeed Hassan.

Same setup as test_club_portfolio_api.py: in-memory SQLite, get_db and
get_current_user overridden, `env["as"](user)` switches the caller.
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
from backend.models import Base, Club, ClubMember, Event, User, app_tables  # noqa: E402
from backend.models.club import CLUB_MEDIA_LIMIT, ClubMedia  # noqa: E402
from backend.services.club_page import club_storage_prefix  # noqa: E402

pytestmark = pytest.mark.asyncio

def storage_url(club_id: int, name: str = "photo.jpg", folder: str = "gallery") -> str:
    """A public URL in the club's own folder of the club-media bucket, the only
    image links the API accepts."""
    return f"{club_storage_prefix(club_id)}{folder}/{name}"


PHOTO = storage_url(1)


def make_user(name: str, role: str = "user") -> User:
    return User(
        id=uuid.uuid4(),
        email=f"{name.lower().replace(' ', '')}@usask.ca",
        full_name=name,
        role=role,
    )


def make_event(event_id: int, club_id: int, organizer: uuid.UUID, start: datetime, status: str) -> Event:
    return Event(
        id=event_id,
        club_id=club_id,
        organizer_id=organizer,
        title=f"Event {event_id}",
        description="d",
        start_time=start,
        end_time=start + timedelta(hours=2),
        location_text=f"Room {event_id}",
        status=status,
        cost=0,
        free_food=False,
    )


@pytest_asyncio.fixture
async def env():
    engine = create_async_engine(
        "sqlite+aiosqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    async with engine.begin() as conn:
        await conn.run_sync(lambda sync: Base.metadata.create_all(sync, tables=app_tables()))
    maker = async_sessionmaker(engine, expire_on_commit=False)

    admin = make_user("Admin", role="admin")
    executive = make_user("Exec")
    other_exec = make_user("Other Exec")
    follower = make_user("Follower")
    outsider = make_user("Outsider")
    now = datetime.now(timezone.utc)

    async with maker() as s:
        s.add_all([admin, executive, other_exec, follower, outsider])
        await s.flush()
        s.add_all(
            [
                Club(id=1, name="Chess", description="c", category="Academic", status="approved", requested_by=executive.id),
                Club(id=2, name="Robotics", description="r", category="Technology", status="approved", requested_by=other_exec.id),
                Club(id=3, name="Pending", description="p", category="Social", status="pending", requested_by=outsider.id),
            ]
        )
        await s.flush()
        s.add_all(
            [
                ClubMember(club_id=1, user_id=executive.id, role="executive", title="President"),
                ClubMember(club_id=2, user_id=other_exec.id, role="executive", title="President"),
                ClubMember(club_id=1, user_id=follower.id, role="member"),
                make_event(1, 1, executive.id, now + timedelta(days=2), "published"),
                make_event(2, 1, executive.id, now + timedelta(days=4), "cancelled"),
                make_event(3, 1, executive.id, now + timedelta(days=6), "draft"),
                make_event(4, 1, executive.id, now - timedelta(days=3), "published"),
                make_event(5, 1, executive.id, now - timedelta(days=5), "cancelled"),
                make_event(9, 2, other_exec.id, now - timedelta(days=1), "published"),
            ]
        )
        await s.commit()

    current = {"user": follower}

    async def override_db():
        async with maker() as session:
            yield session

    async def override_user():
        return AuthenticatedUser(id=current["user"].id, email=current["user"].email)

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = override_user
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield {
            "client": client,
            "as": lambda user: current.__setitem__("user", user),
            "maker": maker,
            "u": {
                "admin": admin,
                "exec": executive,
                "other_exec": other_exec,
                "follower": follower,
                "outsider": outsider,
            },
        }
    app.dependency_overrides.clear()
    await engine.dispose()


# --- Follow -----------------------------------------------------------------


async def test_follow_and_unfollow_update_count(env):
    c, u = env["client"], env["u"]
    env["as"](u["outsider"])
    r = await c.post("/clubs/1/follow")
    assert r.status_code == 200, r.text
    assert r.json() == {"is_following": True, "follower_count": 2}
    # Idempotent: following again is not an error and does not double count.
    assert (await c.post("/clubs/1/follow")).json()["follower_count"] == 2

    r = await c.delete("/clubs/1/follow")
    assert r.json() == {"is_following": False, "follower_count": 1}
    assert (await c.delete("/clubs/1/follow")).status_code == 200


async def test_follower_count_excludes_executives(env):
    data = (await env["client"].get("/clubs/1")).json()
    assert data["follower_count"] == 1
    assert data["is_following"] is True
    assert data["can_edit"] is False


async def test_executives_cannot_follow_or_unfollow(env):
    c, u = env["client"], env["u"]
    env["as"](u["exec"])
    assert (await c.post("/clubs/1/follow")).status_code == 400
    assert (await c.delete("/clubs/1/follow")).status_code == 400
    # The executive row must survive the refused unfollow.
    assert (await c.get("/clubs/1")).json()["can_edit"] is True


async def test_follow_pending_or_missing_club_is_404(env):
    c = env["client"]
    assert (await c.post("/clubs/3/follow")).status_code == 404
    assert (await c.post("/clubs/999/follow")).status_code == 404


async def test_legacy_join_alias_still_works(env):
    c, u = env["client"], env["u"]
    env["as"](u["outsider"])
    assert (await c.post("/clubs/1/join")).status_code == 201
    assert (await c.get("/clubs/1")).json()["is_following"] is True


# --- Portfolio payload ------------------------------------------------------


async def test_upcoming_includes_cancelled_with_time_and_place(env):
    data = (await env["client"].get("/clubs/1")).json()
    upcoming = data["upcoming_events"]
    assert [e["id"] for e in upcoming] == [1, 2]  # draft 3 hidden
    assert upcoming[1]["status"] == "cancelled"
    assert upcoming[0]["location_text"] == "Room 1"
    assert upcoming[0]["end_time"] is not None
    # Past: published only, no time/place.
    past = data["past_events"]
    assert [e["id"] for e in past] == [4]
    assert past[0]["location_text"] is None


async def test_can_edit_is_false_for_general_admin(env):
    env["as"](env["u"]["admin"])
    assert (await env["client"].get("/clubs/1")).json()["can_edit"] is False


# --- Page editing -----------------------------------------------------------


async def test_executive_can_edit_page_and_links_are_cleaned(env):
    c = env["client"]
    env["as"](env["u"]["exec"])
    r = await c.patch(
        "/clubs/1/page",
        json={
            "about": "We play chess.",
            "cover_color": "#AABBCC",
            "logo_url": storage_url(1, "logo.png", "logo"),
            "instagram_url": "@usask.chess",
            "facebook_url": "facebook.com/usaskchess/",
            "contact_email": "Chess@USask.ca",
            "contact_email_public": False,
        },
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["about"] == "We play chess."
    assert data["cover_color"] == "#aabbcc"
    assert data["instagram_url"] == "https://www.instagram.com/usask.chess"
    assert data["facebook_url"] == "https://www.facebook.com/usaskchess"
    # Executives still see a hidden email; followers do not.
    assert data["contact_email"] == "chess@usask.ca"
    env["as"](env["u"]["follower"])
    assert (await c.get("/clubs/1")).json()["contact_email"] is None


async def test_patch_is_partial_and_blank_clears(env):
    c = env["client"]
    env["as"](env["u"]["exec"])
    await c.patch("/clubs/1/page", json={"about": "A", "cover_color": "#000000"})
    r = await c.patch("/clubs/1/page", json={"about": ""})
    assert r.json()["about"] is None
    assert r.json()["cover_color"] == "#000000"  # untouched

    cover = storage_url(1, "c.png", "cover")
    assert (await c.patch("/clubs/1/page", json={"cover_url": cover})).json()["cover_url"] == cover
    # Clearing an image is always allowed (no storage URL to check).
    assert (await c.patch("/clubs/1/page", json={"cover_url": None})).json()["cover_url"] is None


@pytest.mark.parametrize("who", ["follower", "outsider", "admin", "other_exec"])
async def test_edit_refused_for_non_executives(env, who):
    env["as"](env["u"][who])
    r = await env["client"].patch("/clubs/1/page", json={"about": "hacked"})
    assert r.status_code == 403


@pytest.mark.parametrize(
    "body",
    [
        {"cover_color": "red"},
        {"cover_color": "#12345"},
        {"cover_color": "#GGGGGG"},
        {"logo_url": "http://img.example.com/a.png"},
        {"cover_url": "javascript:alert(1)"},
        # Only files in this club's own storage folder are accepted.
        {"logo_url": "https://img.example.com/logo.png"},
        {"logo_url": storage_url(2, "logo.png", "logo")},
        {"cover_url": storage_url(1, "../../2/cover/x.png", "cover")},
        {"cover_url": club_storage_prefix(1)},
        {"instagram_url": "https://twitter.com/chess"},
        {"contact_email": "not-an-email"},
        {"about": "x" * 2001},
        {"description": "x" * 201},
        {"description": None},
    ],
)
async def test_invalid_page_values_are_422(env, body):
    env["as"](env["u"]["exec"])
    assert (await env["client"].patch("/clubs/1/page", json=body)).status_code == 422


async def test_edit_pending_club_is_404(env):
    env["as"](env["u"]["outsider"])
    assert (await env["client"].patch("/clubs/3/page", json={"about": "x"})).status_code == 404


# --- Gallery ----------------------------------------------------------------


async def test_gallery_add_edit_delete_and_preview(env):
    c = env["client"]
    env["as"](env["u"]["exec"])
    ids = []
    for i in range(7):
        r = await c.post("/clubs/1/media", json={"url": storage_url(1, f"{i}.jpg"), "caption": f"c{i}", "event_id": 4 if i < 2 else None})
        assert r.status_code == 201, r.text
        ids.append(r.json()["id"])

    data = (await c.get("/clubs/1")).json()
    assert data["photo_count"] == 7
    assert [m["id"] for m in data["gallery_preview"]] == ids[:4]
    assert data["past_events"][0]["photo_count"] == 2
    assert len((await c.get("/clubs/1/media", params={"event_id": 4})).json()) == 2

    r = await c.patch(f"/clubs/1/media/{ids[0]}", json={"caption": ""})
    assert r.json()["caption"] is None
    # Cropping points the photo at the cropped file; caption and event stay.
    cropped = storage_url(1, "cropped.jpg")
    r = await c.patch(f"/clubs/1/media/{ids[1]}", json={"url": cropped})
    assert r.status_code == 200, r.text
    assert (r.json()["url"], r.json()["caption"], r.json()["event_id"]) == (cropped, "c1", 4)
    # The crop must be a file in this club's own folder, like a new photo.
    for bad in (None, "http://x.com/a.jpg", "https://tracker.example.com/x.jpg", storage_url(2, "x.jpg")):
        r = await c.patch(f"/clubs/1/media/{ids[1]}", json={"url": bad})
        assert r.status_code == 422, bad
    assert (await c.get("/clubs/1/media")).json()[1]["url"] == cropped  # unchanged
    assert (await c.delete(f"/clubs/1/media/{ids[0]}")).status_code == 204
    assert len((await c.get("/clubs/1/media")).json()) == 6


async def test_gallery_writes_refused_for_non_executives(env):
    c, u = env["client"], env["u"]
    env["as"](u["exec"])
    mid = (await c.post("/clubs/1/media", json={"url": PHOTO})).json()["id"]
    for who in ("follower", "admin", "other_exec"):
        env["as"](u[who])
        assert (await c.post("/clubs/1/media", json={"url": PHOTO})).status_code == 403
        assert (await c.patch(f"/clubs/1/media/{mid}", json={"caption": "x"})).status_code == 403
        assert (await c.delete(f"/clubs/1/media/{mid}")).status_code == 403
    # Anyone signed in can view.
    assert len((await c.get("/clubs/1/media")).json()) == 1


async def test_gallery_rejects_bad_input(env):
    c = env["client"]
    env["as"](env["u"]["exec"])
    assert (await c.post("/clubs/1/media", json={"url": "http://x.com/a.jpg"})).status_code == 422
    # Outside hosts and other clubs' folders are refused.
    assert (await c.post("/clubs/1/media", json={"url": "https://x.com/a.jpg"})).status_code == 422
    assert (await c.post("/clubs/1/media", json={"url": storage_url(2)})).status_code == 422
    assert (await c.post("/clubs/1/media", json={"url": PHOTO, "caption": "x" * 301})).status_code == 422
    # Event 9 belongs to another club.
    assert (await c.post("/clubs/1/media", json={"url": PHOTO, "event_id": 9})).status_code == 422
    # Another club's photo id is a 404 here, not an edit.
    env["as"](env["u"]["other_exec"])
    other = (await c.post("/clubs/2/media", json={"url": storage_url(2)})).json()["id"]
    env["as"](env["u"]["exec"])
    assert (await c.delete(f"/clubs/1/media/{other}")).status_code == 404


async def test_gallery_cap(env):
    async with env["maker"]() as s:
        s.add_all([ClubMedia(club_id=1, url=PHOTO, sort_order=i) for i in range(CLUB_MEDIA_LIMIT)])
        await s.commit()
    env["as"](env["u"]["exec"])
    assert (await env["client"].post("/clubs/1/media", json={"url": PHOTO})).status_code == 409


async def test_media_of_pending_club_is_404(env):
    assert (await env["client"].get("/clubs/3/media")).status_code == 404


# --- Directory --------------------------------------------------------------


async def test_directory_following_flags_and_tab(env):
    c = env["client"]
    async with env["maker"]() as s:
        club = await s.get(Club, 1)
        club.cover_color = "#112233"
        await s.commit()

    cards = {card["id"]: card for card in (await c.get("/clubs")).json()}
    assert cards[1]["is_following"] is True and cards[2]["is_following"] is False
    assert cards[1]["follower_count"] == 1
    assert cards[1]["cover_color"] == "#112233"
    assert cards[1]["member_count"] == 2  # old meaning unchanged

    assert [card["id"] for card in (await c.get("/clubs", params={"following": True})).json()] == [1]
    assert [card["id"] for card in (await c.get("/clubs/following")).json()] == [1]

    env["as"](env["u"]["outsider"])
    assert (await c.get("/clubs/following")).json() == []


async def test_event_image_prefers_tagged_photo_over_poster(env):
    c = env["client"]
    async with env["maker"]() as s:
        event = await s.get(Event, 4)
        event.poster_url = "https://posters.example.com/4.jpg"
        await s.commit()
    data = (await c.get("/clubs/1")).json()
    assert data["past_events"][0]["image_url"] == "https://posters.example.com/4.jpg"
    assert data["upcoming_events"][0]["image_url"] is None

    env["as"](env["u"]["exec"])
    await c.post("/clubs/1/media", json={"url": PHOTO, "event_id": 4})
    data = (await c.get("/clubs/1")).json()
    assert data["past_events"][0]["image_url"] == PHOTO


# --- Likes and saves ------------------------------------------------------------


async def test_like_and_save_are_idempotent_and_per_user(env):
    c, u = env["client"], env["u"]
    env["as"](u["exec"])
    mid = (await c.post("/clubs/1/media", json={"url": PHOTO})).json()["id"]

    env["as"](u["follower"])
    r = await c.post(f"/clubs/1/media/{mid}/like")
    assert r.status_code == 200, r.text
    assert r.json() == {"media_id": mid, "like_count": 1, "liked_by_me": True, "saved_by_me": False}
    assert (await c.post(f"/clubs/1/media/{mid}/like")).json()["like_count"] == 1  # no double count
    assert (await c.post(f"/clubs/1/media/{mid}/save")).json()["saved_by_me"] is True

    # Anyone signed in can react (not only followers or executives).
    env["as"](u["outsider"])
    r = (await c.post(f"/clubs/1/media/{mid}/like")).json()
    assert r["like_count"] == 2 and r["saved_by_me"] is False  # saves are per user

    listed = (await c.get("/clubs/1/media")).json()[0]
    assert listed["like_count"] == 2 and listed["liked_by_me"] is True and listed["saved_by_me"] is False
    preview = (await c.get("/clubs/1")).json()["gallery_preview"][0]
    assert preview["like_count"] == 2

    r = (await c.delete(f"/clubs/1/media/{mid}/like")).json()
    assert r["like_count"] == 1 and r["liked_by_me"] is False
    assert (await c.delete(f"/clubs/1/media/{mid}/like")).status_code == 200

    env["as"](u["follower"])
    assert (await c.delete(f"/clubs/1/media/{mid}/save")).json()["saved_by_me"] is False


async def test_react_to_missing_or_other_clubs_photo_is_404(env):
    c, u = env["client"], env["u"]
    env["as"](u["other_exec"])
    other = (await c.post("/clubs/2/media", json={"url": storage_url(2)})).json()["id"]
    env["as"](u["follower"])
    assert (await c.post(f"/clubs/1/media/{other}/like")).status_code == 404
    assert (await c.post("/clubs/1/media/9999/save")).status_code == 404
    assert (await c.post(f"/clubs/3/media/{other}/like")).status_code == 404  # pending club



async def test_directory_marks_clubs_the_viewer_runs(env):
    c = env["client"]
    env["as"](env["u"]["exec"])
    cards = {card["id"]: card for card in (await c.get("/clubs")).json()}
    assert cards[1]["is_executive"] is True and cards[1]["is_following"] is False
    assert cards[2]["is_executive"] is False
    assert cards[1]["created_at"] is not None

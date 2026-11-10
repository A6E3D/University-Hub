"""Endpoint tests for club requests, admin review, user roles and pin placement.

Run with an in-memory SQLite database and the auth dependency overridden, so no
Supabase project is needed. Needs dev deps: pytest, pytest-asyncio, aiosqlite, httpx.
Owner: Muhammad Abeed Hassan.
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
from backend.models import Base, Building, Club, ClubMember, Event, User, app_tables  # noqa: E402

pytestmark = pytest.mark.asyncio


def make_user(name: str, role: str = "user") -> User:
    return User(
        id=uuid.uuid4(),
        email=f"{name.lower()}@usask.ca",
        full_name=name,
        role=role,
    )


@pytest_asyncio.fixture
async def env():
    engine = create_async_engine(
        "sqlite+aiosqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    async with engine.begin() as conn:
        await conn.run_sync(lambda c: Base.metadata.create_all(c, tables=app_tables()))
    maker = async_sessionmaker(engine, expire_on_commit=False)

    admin = make_user("Ada", role="admin")
    student = make_user("Sam")
    friend = make_user("Fran")
    clubby = make_user("Cleo")  # executive of the approved Chess Club
    async with maker() as s:
        s.add_all([admin, student, friend, clubby])
        await s.flush()
        s.add(Building(id=1, name="Thorvaldson", code="THORV", latitude=52.1295, longitude=-106.6335))
        s.add(Club(id=100, name="Chess Club", description="Pawns", category="Social",
                   status="approved", requested_by=clubby.id))
        s.add(ClubMember(club_id=100, user_id=clubby.id, role="executive", title="President"))
        s.add(Club(id=101, name="Other Club", description="Not mine", category="Arts",
                   status="approved", requested_by=friend.id))
        now = datetime.now(timezone.utc)
        for eid, cid in ((1, 100), (2, 101)):
            s.add(Event(id=eid, club_id=cid, organizer_id=clubby.id, title=f"Event {eid}",
                        description="d", start_time=now + timedelta(days=1),
                        end_time=now + timedelta(days=1, hours=2), location_text="TBD",
                        status="published", cost=0, free_food=False))
        await s.commit()

    current = {"user": student}

    async def override_db():
        async with maker() as session:
            yield session

    async def override_user():
        return AuthenticatedUser(id=current["user"].id, email=current["user"].email)

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = override_user
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        yield {"client": client, "as": lambda u: current.__setitem__("user", u),
               "users": dict(admin=admin, student=student, friend=friend, clubby=clubby)}
    app.dependency_overrides.clear()
    await engine.dispose()


def body(**over):
    base = {"name": "Robotics", "description": "Build robots", "category": "Technology",
            "executives": [{"email": "fran@usask.ca", "title": "Treasurer"}]}
    base.update(over)
    return base


async def test_create_request_pending_with_requester_as_founder(env):
    c = env["client"]
    r = await c.post("/clubs", json=body())
    assert r.status_code == 201, r.text
    data = r.json()
    assert data["status"] == "pending" and data["requested_by"]["email"] == "sam@usask.ca"
    titles = {e["email"]: e["title"] for e in data["executives"]}
    assert titles == {"fran@usask.ca": "Treasurer", "sam@usask.ca": "Founder"}
    mine = (await c.get("/clubs/requests/mine")).json()
    assert [m["name"] for m in mine] == ["Robotics"]


async def test_validation_and_unknown_email(env):
    c = env["client"]
    assert (await c.post("/clubs", json=body(name="ab"))).status_code == 422
    assert (await c.post("/clubs", json=body(executives=[]))).status_code == 422
    assert (await c.post("/clubs", json=body(category="Nope"))).status_code == 422
    assert (await c.post("/clubs", json=body(description="   "))).status_code == 422
    r = await c.post("/clubs", json=body(executives=[{"email": "ghost@usask.ca", "title": ""}]))
    assert r.status_code == 422
    assert r.json()["detail"][0]["loc"] == ["body", "executives", 0, "email"]
    assert "ghost@usask.ca" in r.json()["detail"][0]["msg"]
    dup = body(executives=[{"email": "fran@usask.ca", "title": ""}, {"email": "FRAN@usask.ca", "title": ""}])
    assert (await c.post("/clubs", json=dup)).status_code == 422


async def test_duplicate_name_409_and_resubmit_after_reject(env):
    c = env["client"]
    assert (await c.post("/clubs", json=body(name="chess club"))).status_code == 409
    club_id = (await c.post("/clubs", json=body())).json()["id"]
    assert (await c.post("/clubs", json=body())).status_code == 409  # still pending

    env["as"](env["users"]["admin"])
    assert (await c.post(f"/admin/clubs/{club_id}/reject", json={"reason": "Too vague"})).status_code == 200

    env["as"](env["users"]["student"])
    again = await c.post("/clubs", json=body(description="Much clearer now"))
    assert again.status_code == 201 and again.json()["id"] == club_id
    assert again.json()["status"] == "pending" and again.json()["rejection_reason"] is None


async def test_admin_review_flow_and_roles(env):
    c, u = env["client"], env["users"]
    club_id = (await c.post("/clubs", json=body())).json()["id"]

    # Non-admins are blocked on every admin route.
    assert (await c.get("/admin/clubs")).status_code == 403
    assert (await c.post(f"/admin/clubs/{club_id}/approve")).status_code == 403
    assert (await c.post(f"/admin/clubs/{club_id}/reject", json={"reason": "x"})).status_code == 403
    assert (await c.get("/admin/users")).status_code == 403

    env["as"](u["admin"])
    pending = (await c.get("/admin/clubs")).json()
    assert [p["id"] for p in pending] == [club_id]
    assert (await c.post(f"/admin/clubs/{club_id}/reject", json={"reason": "  "})).status_code == 422
    assert (await c.post("/admin/clubs/9999/approve")).status_code == 404

    ok = await c.post(f"/admin/clubs/{club_id}/approve")
    assert ok.status_code == 200 and ok.json()["status"] == "approved"
    # The decision records who made it and when (shown in the admin UI).
    assert ok.json()["reviewed_by"]["email"] and ok.json()["reviewed_at"] is not None
    assert (await c.post(f"/admin/clubs/{club_id}/approve")).status_code == 409
    assert (await c.post(f"/admin/clubs/{club_id}/reject", json={"reason": "late"})).status_code == 409
    assert (await c.get("/admin/clubs")).json() == []

    env["as"](u["student"])
    directory = (await c.get("/clubs?q=robot")).json()
    assert directory[0]["name"] == "Robotics"
    assert directory[0]["member_count"] == 2 and directory[0]["executive_count"] == 2


async def test_reject_stores_reason_for_requester(env):
    c, u = env["client"], env["users"]
    club_id = (await c.post("/clubs", json=body())).json()["id"]
    env["as"](u["admin"])
    r = await c.post(f"/admin/clubs/{club_id}/reject", json={"reason": "Duplicate of another club"})
    assert r.status_code == 200 and r.json()["rejection_reason"] == "Duplicate of another club"
    env["as"](u["student"])
    mine = (await c.get("/clubs/requests/mine")).json()
    assert mine[0]["status"] == "rejected" and mine[0]["rejection_reason"] == "Duplicate of another club"
    assert club_id not in [x["id"] for x in (await c.get("/clubs")).json()]


async def test_directory_filters(env):
    c = env["client"]
    names = [x["name"] for x in (await c.get("/clubs")).json()]
    assert names == ["Chess Club", "Other Club"]
    assert [x["name"] for x in (await c.get("/clubs?category=Arts")).json()] == ["Other Club"]
    assert (await c.get("/clubs?q=%25")).json() == []  # '%' is literal, not a wildcard
    assert (await c.get("/clubs?category=Bogus")).status_code == 422


async def test_admin_users_directory_is_read_only(env):
    c, u = env["client"], env["users"]
    env["as"](u["admin"])
    found = (await c.get("/admin/users?q=cle")).json()
    assert [x["email"] for x in found] == ["cleo@usask.ca"]
    assert found[0]["executive_of"] == ["Chess Club"]
    assert "is_club_admin" not in found[0]  # the flag is gone: executives manage their clubs
    assert (await c.patch(f"/admin/users/{u['friend'].id}", json={})).status_code in (404, 405)  # route removed


async def test_me_reports_whether_the_user_manages_a_club(env):
    c, u = env["client"], env["users"]
    assert (await c.get("/users/me")).json()["manages_clubs"] is False
    env["as"](u["clubby"])
    me = (await c.get("/users/me")).json()
    assert me["manages_clubs"] is True and "is_club_admin" not in me


async def test_pin_placement_permissions_and_validation(env):
    c, u = env["client"], env["users"]
    # Plain student: 403 on both routes.
    assert (await c.get("/map/events/placeable")).status_code == 403
    assert (await c.patch("/map/events/1/location", json={"latitude": 52.13, "longitude": -106.63})).status_code == 403

    env["as"](u["clubby"])
    placeable = (await c.get("/map/events/placeable")).json()
    assert [e["id"] for e in placeable] == [1]  # only own club's event

    ok = await c.patch("/map/events/1/location",
                       json={"latitude": 52.1301, "longitude": -106.6322, "building_id": 1})
    assert ok.status_code == 200
    assert ok.json()["latitude"] == pytest.approx(52.1301) and ok.json()["building_id"] == 1

    # building_id omitted -> left alone; explicit null -> cleared.
    keep = await c.patch("/map/events/1/location", json={"latitude": 52.131, "longitude": -106.633})
    assert keep.json()["building_id"] == 1
    clear = await c.patch("/map/events/1/location",
                          json={"latitude": 52.131, "longitude": -106.633, "building_id": None})
    assert clear.json()["building_id"] is None

    assert (await c.patch("/map/events/1/location", json={"latitude": 40.0, "longitude": -106.63})).status_code == 422
    assert (await c.patch("/map/events/1/location",
                          json={"latitude": 52.13, "longitude": -106.63, "building_id": 999})).status_code == 422
    assert (await c.patch("/map/events/2/location", json={"latitude": 52.13, "longitude": -106.63})).status_code == 403
    assert (await c.patch("/map/events/999/location", json={"latitude": 52.13, "longitude": -106.63})).status_code == 404


async def test_executive_manages_club_once_it_is_approved(env):
    """No admin toggle: executives of an approved club manage it automatically."""
    c, u = env["client"], env["users"]
    club_id = (await c.post("/clubs", json=body())).json()["id"]  # Fran is an executive

    env["as"](u["friend"])
    assert (await c.get("/map/events/placeable")).status_code == 403  # club still pending
    assert (await c.get("/users/me")).json()["manages_clubs"] is False

    env["as"](u["admin"])
    assert (await c.post(f"/admin/clubs/{club_id}/approve")).status_code == 200

    env["as"](u["friend"])
    assert (await c.get("/map/events/placeable")).status_code == 200
    assert (await c.get("/users/me")).json()["manages_clubs"] is True
    assert (await c.patch("/map/events/1/location", json={"latitude": 52.13, "longitude": -106.63})).status_code == 403

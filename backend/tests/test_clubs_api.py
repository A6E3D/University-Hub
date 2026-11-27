"""Endpoint tests for club requests, admin review, user roles and pin placement.

Run with an in-memory SQLite database and the auth dependency overridden, so no
Supabase project is needed. Needs dev deps: pytest, pytest-asyncio, aiosqlite, httpx.
Owner: Muhammad Abeed Hassan.
"""

import asyncio
import os
import uuid
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import delete, text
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


# ---------------------------------------------------------------------------
# Deliverable 3 cases (docs/qa-plan.md §5.3). Named by case ID so the pytest
# output maps 1:1 onto the evidence table. IT-A1-A5, IT-A7, IT-A9 and IT-A10
# are the tests above; these add the remaining endpoint cases. The unit tests
# (UT-A1-A3) are in test_clubs_models.py.
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("who", ["student", "clubby"])
async def test_it_a6_admin_club_queue_is_admin_only(env, who):
    # A club executive is still not a general admin, so both get 403.
    env["as"](env["users"][who])
    for status_filter in ("", "?status=pending"):
        assert (await env["client"].get(f"/admin/clubs{status_filter}")).status_code == 403


async def test_it_a11_executive_pin_is_saved_where_placed(env):
    c, u = env["client"], env["users"]
    env["as"](u["clubby"])
    r = await c.patch("/map/events/1/location", json={"latitude": 52.1310, "longitude": -106.6400})
    assert r.status_code == 200, r.text
    # Read it back through a different endpoint: proves it was committed, not
    # just echoed from the request body.
    saved = next(e for e in (await c.get("/map/events/placeable")).json() if e["id"] == 1)
    assert saved["latitude"] == pytest.approx(52.1310)
    assert saved["longitude"] == pytest.approx(-106.6400)


async def test_it_a12_pin_off_campus_or_unknown_building_rejected(env):
    c, u = env["client"], env["users"]
    env["as"](u["clubby"])
    # Boundary: the campus box is centre ± 0.02°. 0.019° inside passes, 0.021° fails.
    inside = await c.patch("/map/events/1/location", json={"latitude": 52.1324 + 0.019, "longitude": -106.634})
    assert inside.status_code == 200
    outside = await c.patch("/map/events/1/location", json={"latitude": 52.1324 + 0.021, "longitude": -106.634})
    assert outside.status_code == 422
    unknown = await c.patch("/map/events/1/location",
                            json={"latitude": 52.13, "longitude": -106.63, "building_id": 999})
    assert unknown.status_code == 422
    # A rejected request must not have moved the pin.
    saved = next(e for e in (await c.get("/map/events/placeable")).json() if e["id"] == 1)
    assert saved["latitude"] == pytest.approx(52.1324 + 0.019)


async def test_it_a13_placeable_list_is_executives_only(env):
    r = await env["client"].get("/map/events/placeable")  # Sam: a normal user
    assert r.status_code == 403
    assert r.json()["detail"] == "Club executives only"


async def test_it_a14_pin_of_cancelled_or_ended_event_cannot_move(env):
    """Defect found in review (L2): the placeable list hides cancelled and ended
    events, but PATCH still moved their pins. Both must now give 409."""
    c, u = env["client"], env["users"]
    env["as"](u["clubby"])
    now = datetime.now(timezone.utc)
    maker_db = app.dependency_overrides[get_db]
    async for s in maker_db():
        s.add(Event(id=3, club_id=100, organizer_id=u["clubby"].id, title="Cancelled", description="d",
                    start_time=now + timedelta(days=1), end_time=now + timedelta(days=1, hours=1),
                    location_text="TBD", status="cancelled", cost=0, free_food=False))
        s.add(Event(id=4, club_id=100, organizer_id=u["clubby"].id, title="Ended", description="d",
                    start_time=now - timedelta(hours=3), end_time=now - timedelta(hours=1),
                    location_text="TBD", status="published", cost=0, free_food=False))
        await s.commit()
    point = {"latitude": 52.13, "longitude": -106.63}
    assert (await c.patch("/map/events/3/location", json=point)).status_code == 409
    assert (await c.patch("/map/events/4/location", json=point)).status_code == 409
    assert (await c.patch("/map/events/1/location", json=point)).status_code == 200  # live one still works


async def test_it_a8_directory_hides_pending_clubs_and_combines_filters(env):
    # test_directory_filters only seeds approved clubs, so it can't show that a
    # pending request is hidden. Same category + matching name isolates status.
    c = env["client"]
    pending = (await c.post("/clubs", json=body(name="Chess Openings", category="Social"))).json()
    assert pending["status"] == "pending"
    names = [x["name"] for x in (await c.get("/clubs?category=Social&q=chess")).json()]
    assert names == ["Chess Club"]  # approved match only; the pending one is hidden
    assert (await c.get("/clubs?category=Arts&q=chess")).json() == []  # both filters must match (AND)


async def test_l1_deleting_the_founder_keeps_an_approved_club(env):
    """Inspection finding L1: clubs.requested_by was ON DELETE CASCADE, so
    deleting the founder's account deleted the approved club with it. It is
    now SET NULL and the request shows no requester ("Former member")."""
    c, u = env["client"], env["users"]
    async for s in app.dependency_overrides[get_db]():
        # SQLite only enforces foreign keys (and their ON DELETE actions) when asked.
        await s.execute(text("PRAGMA foreign_keys=ON"))
        await s.execute(delete(User).where(User.id == u["clubby"].id))
        await s.commit()

    env["as"](u["admin"])
    approved = (await c.get("/admin/clubs?status=approved")).json()
    chess = next(x for x in approved if x["id"] == 100)
    assert chess["name"] == "Chess Club" and chess["requested_by"] is None
    assert "Chess Club" in [x["name"] for x in (await c.get("/clubs")).json()]


async def test_m1_two_admins_deciding_at_once_only_one_wins(env):
    """Inspection finding M1: approve and reject used to read, check "pending"
    and commit separately, so two admins acting at once could both succeed.
    Now exactly one decision is applied and the other gets 409."""
    c, u = env["client"], env["users"]
    club_id = (await c.post("/clubs", json=body())).json()["id"]
    env["as"](u["admin"])
    approve, reject = await asyncio.gather(
        c.post(f"/admin/clubs/{club_id}/approve"),
        c.post(f"/admin/clubs/{club_id}/reject", json={"reason": "Too vague"}),
    )
    assert sorted([approve.status_code, reject.status_code]) == [200, 409]
    winner = approve if approve.status_code == 200 else reject
    async for s in app.dependency_overrides[get_db]():
        club = await s.get(Club, club_id)
        assert club.status == winner.json()["status"]
        # Approved clubs are ratified today (campus time, L3); rejected ones never are.
        expected = datetime.now(ZoneInfo("America/Regina")).date() if club.status == "approved" else None
        assert club.ratified_on == expected


async def test_m1_reject_clears_a_stale_ratification_date(env):
    c, u = env["client"], env["users"]
    async for s in app.dependency_overrides[get_db]():
        s.add(Club(id=200, name="Stale Club", description="d", category="Arts", status="pending",
                   requested_by=u["student"].id, ratified_on=date(2020, 1, 1)))
        await s.commit()
    env["as"](u["admin"])
    r = await c.post("/admin/clubs/200/reject", json={"reason": "No"})
    assert r.status_code == 200 and r.json()["status"] == "rejected"
    async for s in app.dependency_overrides[get_db]():
        assert (await s.get(Club, 200)).ratified_on is None


async def test_l4_names_differing_only_in_case_cannot_both_be_saved(env):
    """Inspection finding L4: the database itself now refuses a club whose
    name matches another one ignoring case, even if the API check is skipped."""
    from sqlalchemy.exc import IntegrityError

    async for s in app.dependency_overrides[get_db]():
        s.add(Club(name="CHESS CLUB", description="d", category="Social", status="pending",
                   requested_by=env["users"]["student"].id))
        with pytest.raises(IntegrityError):
            await s.commit()


async def test_l5_pin_errors_name_the_field(env):
    """Inspection finding L5: the pin endpoint's 422s are field-shaped like the
    rest of the API, so the form can attach them to the right field."""
    c = env["client"]
    env["as"](env["users"]["clubby"])
    off = await c.patch("/map/events/1/location", json={"latitude": 40.0, "longitude": -106.63})
    assert off.status_code == 422
    assert off.json()["detail"][0]["loc"] == ["body", "latitude"]
    assert off.json()["detail"][0]["msg"] == "That location is outside campus"
    unknown = await c.patch("/map/events/1/location",
                            json={"latitude": 52.13, "longitude": -106.63, "building_id": 999})
    assert unknown.json()["detail"][0]["loc"] == ["body", "building_id"]


async def test_m2_resubmitting_replaces_the_previous_executives(env):
    """Inspection finding M2: a rejected request resubmitted with a different
    executive list must drop the old executives, not add to them."""
    c, u = env["client"], env["users"]
    first = await c.post("/clubs", json=body())  # Fran (Treasurer) + Sam (Founder)
    club_id = first.json()["id"]
    env["as"](u["admin"])
    await c.post(f"/admin/clubs/{club_id}/reject", json={"reason": "Wrong executives"})

    env["as"](u["student"])
    again = await c.post("/clubs", json=body(executives=[{"email": "cleo@usask.ca", "title": "VP"}]))
    assert again.status_code == 201 and again.json()["id"] == club_id
    titles = {e["email"]: e["title"] for e in again.json()["executives"]}
    assert titles == {"cleo@usask.ca": "VP", "sam@usask.ca": "Founder"}  # Fran is gone

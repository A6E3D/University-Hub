"""Incident reports, heat map, voting, building summary and moderation (E2A).

QA plan §5.1: UT-S7 to UT-S13 and IT-S4 to IT-S16. In-memory SQLite with auth
overridden, like test_clubs_api.py. Owner: Mir Shabab Hasnat.
"""

import os
import uuid
from datetime import UTC, datetime, timedelta

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from pydantic import ValidationError
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite://")
os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")

from backend.api_types.incidents import IncidentCreate, VoteIn, incident_reference  # noqa: E402
from backend.auth import AuthenticatedUser, get_current_user  # noqa: E402
from backend.backend_api import app  # noqa: E402
from backend.db_helper import get_db  # noqa: E402
from backend.models import Base, Building, IncidentCategory, IncidentReport, User, app_tables  # noqa: E402
from backend.services.incidents import HEAT_WEIGHT, severity_from_votes  # noqa: E402

RIEL = (52.1302, -106.6302)
NOW = datetime.now(UTC)


def make_user(name: str, role: str = "user") -> User:
    return User(id=uuid.uuid4(), email=f"{name.lower()}@usask.ca", full_name=name, role=role)


def report(rid: int, reporter: User, *, severity: str = "medium", moderation: str = "approved",
           category_id: int = 1, building_id: int | None = 1, days_ago: int = 1) -> IncidentReport:
    return IncidentReport(
        id=rid, reporter_id=reporter.id, category_id=category_id, reported_severity=severity,
        severity=severity, description="Broken door handle on the east entrance",
        occurred_at=NOW - timedelta(days=days_ago), latitude=RIEL[0], longitude=RIEL[1],
        building_id=building_id, moderation_status=moderation,
    )


@pytest_asyncio.fixture
async def env():
    engine = create_async_engine(
        "sqlite+aiosqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    async with engine.begin() as conn:
        await conn.run_sync(lambda c: Base.metadata.create_all(c, tables=app_tables()))
    maker = async_sessionmaker(engine, expire_on_commit=False)

    admin, sam, kai = make_user("Ada", role="admin"), make_user("Sam"), make_user("Kai")
    async with maker() as s:
        s.add_all([admin, sam, kai])
        await s.flush()
        s.add(Building(id=1, name="Place Riel", code="RIEL", latitude=RIEL[0], longitude=RIEL[1]))
        s.add(Building(id=2, name="Arts Building", code="ARTS", latitude=52.1324, longitude=-106.6378))
        s.add(IncidentCategory(id=1, name="Maintenance", is_dangerous=False))
        s.add(IncidentCategory(id=2, name="Safety", is_dangerous=True))
        await s.commit()

    current = {"user": sam}

    async def override_db():
        async with maker() as session:
            yield session

    async def override_user():
        return AuthenticatedUser(id=current["user"].id, email=current["user"].email)

    async def add(*rows):
        async with maker() as s:
            s.add_all(rows)
            await s.commit()

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = override_user
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield {
            "client": client,
            "as": lambda u: current.__setitem__("user", u),
            "add": add,
            "users": dict(admin=admin, sam=sam, kai=kai),
        }
    app.dependency_overrides.clear()
    await engine.dispose()


def valid_report(**changes) -> dict:
    body = {
        "occurred_at": (NOW - timedelta(hours=1)).isoformat(),
        "category_id": 1,
        "severity": "medium",
        "description": "Water leaking from the ceiling in the hallway",
        "latitude": RIEL[0],
        "longitude": RIEL[1],
        "building_id": 1,
    }
    return {**body, **changes}


# --- Unit tests: rules and validation ----------------------------------------


def test_ut_s7_reference_is_inc_plus_six_digits():
    assert incident_reference(123) == "INC-000123"
    assert incident_reference(1) == "INC-000001"


def test_ut_s8_description_needs_at_least_10_characters():
    with pytest.raises(ValidationError) as error:
        IncidentCreate(**valid_report(description="123456789"))  # 9: one below the boundary
    assert error.value.errors()[0]["loc"] == ("description",)
    # Surrounding spaces don't count towards the 10.
    with pytest.raises(ValidationError):
        IncidentCreate(**valid_report(description="   123456789   "))
    assert IncidentCreate(**valid_report(description="1234567890")).description == "1234567890"


def test_ut_s9_incident_time_cannot_be_in_the_future():
    with pytest.raises(ValidationError) as error:
        IncidentCreate(**valid_report(occurred_at=(datetime.now(UTC) + timedelta(days=1)).isoformat()))
    assert "Incident time can't be in the future" in str(error.value)
    # A few minutes ahead is allowed, for clocks that are slightly off.
    IncidentCreate(**valid_report(occurred_at=(datetime.now(UTC) + timedelta(minutes=4)).isoformat()))


def test_ut_s10_location_must_be_on_campus():
    with pytest.raises(ValidationError) as error:
        IncidentCreate(**valid_report(latitude=52.1324 + 0.03))
    assert "Location must be on campus" in str(error.value)
    with pytest.raises(ValidationError):
        IncidentCreate(**valid_report(longitude=-106.634 - 0.03))
    IncidentCreate(**valid_report(latitude=52.1324 + 0.019))  # just inside the boundary


@pytest.mark.parametrize(
    ("reported", "score", "expected"),
    [
        ("medium", 5, "high"),   # boundary: +5 moves one level up
        ("medium", 4, "medium"),  # just below the boundary
        ("medium", -5, "low"),   # boundary: -5 moves one level down
        ("medium", -4, "medium"),
        ("high", 7, "high"),     # can't go above high
        ("low", -9, "low"),      # can't go below low
        ("low", 12, "medium"),   # only ever one level, however many votes
    ],
)
def test_ut_s11_severity_moves_one_level_at_five_net_votes(reported, score, expected):
    assert severity_from_votes(reported, score) == expected


def test_ut_s12_heat_weight_by_severity():
    assert HEAT_WEIGHT == {"low": 0.4, "medium": 0.7, "high": 1.0}


def test_ut_s13_vote_value_must_be_minus_one_zero_or_one():
    for value in (-1, 0, 1):
        assert VoteIn(value=value).value == value
    for value in (2, -2):
        with pytest.raises(ValidationError):
            VoteIn(value=value)


# --- Integration tests: endpoints ----------------------------------------------


async def test_it_s4_new_report_is_pending_with_a_reference(env):
    c = env["client"]
    r = await c.post("/incidents", json=valid_report())
    assert r.status_code == 201, r.text
    created = r.json()
    assert created["moderation_status"] == "pending"
    assert created["reference"] == incident_reference(created["id"])

    mine = (await c.get("/incidents/mine")).json()
    assert [m["id"] for m in mine] == [created["id"]]
    assert mine[0]["moderation_status"] == "pending"


async def test_it_s5_unknown_category_is_a_422_on_that_field(env):
    r = await env["client"].post("/incidents", json=valid_report(category_id=999))
    assert r.status_code == 422
    assert r.json()["detail"][0]["loc"] == ["body", "category_id"]


async def test_it_s6_my_reports_lists_only_mine_newest_first(env):
    c = env["client"]
    first = (await c.post("/incidents", json=valid_report())).json()["id"]
    second = (await c.post("/incidents", json=valid_report(severity="high"))).json()["id"]
    env["as"](env["users"]["kai"])
    await c.post("/incidents", json=valid_report())

    env["as"](env["users"]["sam"])
    mine = (await c.get("/incidents/mine")).json()
    assert [m["id"] for m in mine] == [second, first]


async def test_it_s7_heat_map_shows_only_approved_reports(env):
    sam = env["users"]["sam"]
    await env["add"](report(1, sam, severity="high"), report(2, sam, moderation="pending"))
    heat = (await env["client"].get("/incidents/heatmap")).json()
    assert heat["count"] == 1
    assert [(p["id"], p["weight"]) for p in heat["points"]] == [(1, 1.0)]


async def test_it_s8_heat_map_filters_combine_with_and(env):
    sam = env["users"]["sam"]
    await env["add"](
        report(1, sam, severity="high", category_id=2),   # matches both filters
        report(2, sam, severity="high", category_id=1),   # wrong category
        report(3, sam, severity="low", category_id=2),    # wrong severity
    )
    r = await env["client"].get("/incidents/heatmap", params={"severity": "high", "category_id": 2})
    assert [p["id"] for p in r.json()["points"]] == [1]


async def test_it_s9_date_range_filter_and_reversed_range(env):
    c = env["client"]
    sam = env["users"]["sam"]
    await env["add"](report(1, sam, days_ago=2), report(2, sam, days_ago=20))
    today = datetime.now(UTC).date()
    r = await c.get("/incidents/heatmap", params={"from": str(today - timedelta(days=7)), "to": str(today)})
    assert [p["id"] for p in r.json()["points"]] == [1]

    r = await c.get("/incidents/heatmap", params={"from": str(today), "to": str(today - timedelta(days=1))})
    assert r.status_code == 422


async def test_it_s10_a_user_votes_once_and_zero_removes_the_vote(env):
    c = env["client"]
    await env["add"](report(1, env["users"]["kai"]))
    assert (await c.put("/incidents/1/vote", json={"value": 1})).json()["score"] == 1
    assert (await c.put("/incidents/1/vote", json={"value": 1})).json()["score"] == 1  # still once
    assert (await c.put("/incidents/1/vote", json={"value": -1})).json()["score"] == -1  # changed, not added

    removed = (await c.put("/incidents/1/vote", json={"value": 0})).json()
    assert removed["score"] == 0 and removed["my_vote"] == 0
    detail = (await c.get("/incidents/1")).json()
    assert detail["score"] == 0 and detail["upvotes"] == 0 and detail["downvotes"] == 0


async def test_it_s11_five_upvotes_raise_severity_one_level(env):
    c = env["client"]
    voters = [make_user(f"Voter{i}") for i in range(5)]
    await env["add"](*voters)
    await env["add"](report(1, env["users"]["kai"], severity="medium"))

    for i, voter in enumerate(voters, start=1):
        env["as"](voter)
        result = (await c.put("/incidents/1/vote", json={"value": 1})).json()
        assert result["severity"] == ("high" if i == 5 else "medium")
    assert (await c.get("/incidents/1")).json()["reported_severity"] == "medium"  # what was reported stays


async def test_it_s12_summary_counts_reports_and_unique_reporters(env):
    sam = env["users"]["sam"]
    others = [make_user(f"Reporter{i}") for i in range(5)]
    await env["add"](*others)
    rows = [report(i, sam) for i in range(1, 26)]                                  # 25 from Sam
    rows += [report(26 + i, other) for i, other in enumerate(others)]              # 5 from 5 others
    rows += [report(40, sam, building_id=2), report(41, sam, moderation="pending")]  # not counted
    await env["add"](*rows)

    summary = (await env["client"].get("/incidents/summary", params={"building_id": 1})).json()
    assert summary["total_reports"] == 30
    assert summary["unique_reporters"] == 6
    assert summary["building"] == {"id": 1, "name": "Place Riel"}


async def test_it_s13_no_response_reveals_who_reported(env):
    c = env["client"]
    sam = env["users"]["sam"]
    await env["add"](report(1, sam))
    env["as"](env["users"]["kai"])

    secrets = {str(sam.id), sam.email, sam.full_name}
    responses = [
        (await c.get("/incidents/1")).json(),
        (await c.get("/incidents/heatmap")).json(),
        (await c.get("/incidents")).json(),
        (await c.get("/incidents/summary", params={"building_id": 1})).json(),
    ]

    def walk(value):
        if isinstance(value, dict):
            for key, inner in value.items():
                assert "reporter_id" not in key and "email" not in key, key
                yield from walk(inner)
        elif isinstance(value, list):
            for inner in value:
                yield from walk(inner)
        else:
            yield str(value)

    for response in responses:
        assert not secrets & set(walk(response)), response


async def test_it_s14_normal_user_cannot_use_moderation(env):
    c = env["client"]
    await env["add"](report(1, env["users"]["kai"], moderation="pending"))
    assert (await c.post("/admin/incidents/1/approve")).status_code == 403
    assert (await c.get("/admin/incidents")).status_code == 403
    assert (await c.delete("/admin/incidents/1")).status_code == 403

    env["as"](env["users"]["admin"])
    r = await c.post("/admin/incidents/1/approve")
    assert r.status_code == 200 and r.json()["moderation_status"] == "approved"


async def test_it_s15_status_tracking_needs_an_approved_report(env):
    c = env["client"]
    kai = env["users"]["kai"]
    await env["add"](report(1, kai, moderation="pending"), report(2, kai))
    env["as"](env["users"]["admin"])

    r = await c.patch("/admin/incidents/1/status", json={"resolution_status": "in_progress"})
    assert r.status_code == 409
    r = await c.patch("/admin/incidents/2/status", json={"resolution_status": "resolved"})
    assert r.status_code == 200 and r.json()["resolution_status"] == "resolved"
    r = await c.patch("/admin/incidents/2/status", json={"resolution_status": "closed"})
    assert r.status_code == 422


async def test_it_s16_deleted_report_leaves_the_heat_map(env):
    c = env["client"]
    await env["add"](report(1, env["users"]["kai"]))
    assert (await c.get("/incidents/heatmap")).json()["count"] == 1

    env["as"](env["users"]["admin"])
    assert (await c.delete("/admin/incidents/1")).status_code == 204
    assert (await c.get("/incidents/heatmap")).json()["count"] == 0
    assert (await c.get("/incidents/1")).status_code == 404
    assert (await c.delete("/admin/incidents/1")).status_code == 404

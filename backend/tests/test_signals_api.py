"""Instant signals (Incident now / Activity now) and admin incident status.

In-memory SQLite with auth overridden, like test_clubs_api.py. Needs dev deps:
pytest, pytest-asyncio, aiosqlite, httpx. Owner: Mir Shabab Hasnat.
"""

import os
import uuid
from datetime import UTC, datetime, timedelta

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
from backend.models import (  # noqa: E402
    Base,
    Building,
    IncidentCategory,
    IncidentReport,
    InstantSignal,
    User,
    app_tables,
)

pytestmark = pytest.mark.asyncio

RIEL = (52.1302, -106.6302)


def make_user(name: str, role: str = "user") -> User:
    return User(id=uuid.uuid4(), email=f"{name.lower()}@usask.ca", full_name=name, role=role)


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
        s.add(Building(id=2, name="Arts Building", code="ARTS", latitude=52.1303, longitude=-106.6339))
        s.add(IncidentCategory(id=1, name="Maintenance", is_dangerous=False))
        now = datetime.now(UTC)
        for rid, moderation in ((1, "approved"), (2, "pending")):
            s.add(IncidentReport(
                id=rid, reporter_id=sam.id, category_id=1, reported_severity="low", severity="low",
                description="Broken door handle", occurred_at=now, latitude=RIEL[0], longitude=RIEL[1],
                moderation_status=moderation,
            ))
        # Kai sent an incident and an activity signal 13 h ago: too old for the heat map.
        for kind in ("incident", "activity"):
            s.add(InstantSignal(kind=kind, user_id=kai.id, latitude=RIEL[0], longitude=RIEL[1],
                                created_at=now - timedelta(hours=13)))
        await s.commit()

    current = {"user": sam}

    async def override_db():
        async with maker() as session:
            yield session

    async def override_user():
        return AuthenticatedUser(id=current["user"].id, email=current["user"].email)

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = override_user
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield {"client": client, "as": lambda u: current.__setitem__("user", u),
               "users": dict(admin=admin, sam=sam, kai=kai), "maker": maker}
    app.dependency_overrides.clear()
    await engine.dispose()


def at(kind: str, lat: float = RIEL[0], lng: float = RIEL[1]) -> dict:
    return {"kind": kind, "latitude": lat, "longitude": lng}


async def test_signal_is_created_instantly_and_shown_for_12_hours(env):
    c = env["client"]
    assert (await c.get("/signals")).json() == []  # Kai's 13 h old signal has expired

    r = await c.post("/signals", json=at("incident"))
    assert r.status_code == 201, r.text
    assert r.json()["kind"] == "incident"

    recent = (await c.get("/signals")).json()
    assert [s["kind"] for s in recent] == ["incident"]
    assert (await c.get("/signals?kind=activity")).json() == []


async def test_cooldown_per_kind(env):
    c = env["client"]
    assert (await c.post("/signals", json=at("incident"))).status_code == 201

    again = await c.post("/signals", json=at("incident"))
    assert again.status_code == 429
    assert 0 < again.json()["detail"]["retry_after"] <= 600
    assert again.headers["retry-after"] == str(again.json()["detail"]["retry_after"])

    # The other kind has its own cooldown, and other users aren't affected.
    assert (await c.post("/signals", json=at("activity"))).status_code == 201
    env["as"](env["users"]["kai"])
    assert (await c.post("/signals", json=at("incident"))).status_code == 201

    env["as"](env["users"]["sam"])
    cooldowns = (await c.get("/signals/cooldowns")).json()
    assert cooldowns["incident"] > 0 and cooldowns["activity"] > 0


async def test_activity_signal_is_created_with_its_kind_and_nearest_building(env):
    c = env["client"]
    r = await c.post("/signals", json=at("activity"))
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["kind"] == "activity"
    assert body["building_id"] == 1  # Place Riel, for the per-area counts

    [shown] = (await c.get("/signals?kind=activity")).json()
    assert shown["id"] == body["id"] and shown["building_id"] == 1


async def test_kind_filter_works_both_ways(env):
    c = env["client"]
    assert (await c.post("/signals", json=at("activity"))).status_code == 201
    assert (await c.post("/signals", json=at("incident"))).status_code == 201

    assert [s["kind"] for s in (await c.get("/signals?kind=activity")).json()] == ["activity"]
    assert [s["kind"] for s in (await c.get("/signals?kind=incident")).json()] == ["incident"]
    assert sorted(s["kind"] for s in (await c.get("/signals")).json()) == ["activity", "incident"]
    assert (await c.get("/signals?kind=party")).status_code == 422


async def test_activity_signal_expires_after_12_hours(env):
    c, kai = env["client"], env["users"]["kai"]
    # Kai's 13 h old activity signal is gone and no longer holds a cooldown.
    assert (await c.get("/signals?kind=activity")).json() == []
    env["as"](kai)
    assert (await c.get("/signals/cooldowns")).json() == {"incident": 0, "activity": 0}

    async with env["maker"]() as s:
        s.add(InstantSignal(kind="activity", user_id=kai.id, latitude=RIEL[0], longitude=RIEL[1],
                            created_at=datetime.now(UTC) - timedelta(hours=11)))
        await s.commit()
    assert len((await c.get("/signals?kind=activity")).json()) == 1  # 11 h old: still shown


async def test_signal_must_be_on_campus(env):
    c = env["client"]
    assert (await c.post("/signals", json=at("incident", 49.28, -123.12))).status_code == 422
    assert (await c.post("/signals", json={"kind": "party", "latitude": RIEL[0], "longitude": RIEL[1]})).status_code == 422


async def test_admin_sets_incident_status(env):
    c, u = env["client"], env["users"]
    assert (await c.patch("/admin/incidents/1/status", json={"resolution_status": "resolved"})).status_code == 403

    env["as"](u["admin"])
    r = await c.patch("/admin/incidents/1/status", json={"resolution_status": "in_progress"})
    assert r.status_code == 200 and r.json()["resolution_status"] == "in_progress"
    assert (await c.get("/incidents/1")).json()["resolution_status"] == "in_progress"

    assert (await c.patch("/admin/incidents/1/status", json={"resolution_status": "done"})).status_code == 422
    assert (await c.patch("/admin/incidents/2/status", json={"resolution_status": "resolved"})).status_code == 409
    assert (await c.patch("/admin/incidents/999/status", json={"resolution_status": "resolved"})).status_code == 404

"""Profile endpoints and the setup wizard's fields. Owner: Mir Shabab Hasnat.

In-memory SQLite with auth overridden, like test_clubs_api.py. Needs dev deps:
pytest, pytest-asyncio, aiosqlite, httpx.
"""

import os
import uuid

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
from backend.models import Base, User, app_tables  # noqa: E402

pytestmark = pytest.mark.asyncio


@pytest_asyncio.fixture
async def env():
    engine = create_async_engine(
        "sqlite+aiosqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    async with engine.begin() as conn:
        await conn.run_sync(lambda c: Base.metadata.create_all(c, tables=app_tables()))
    maker = async_sessionmaker(engine, expire_on_commit=False)

    # An account from before the wizard existed: a profile, never onboarded.
    old = User(id=uuid.uuid4(), email="old@usask.ca", full_name="Old Timer", role="user")
    async with maker() as s:
        s.add(old)
        await s.commit()

    current = {"user": AuthenticatedUser(id=uuid.uuid4(), email="new@usask.ca")}

    async def override_db():
        async with maker() as session:
            yield session

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = lambda: current["user"]
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield {
            "client": client,
            "as_old": lambda: current.__setitem__("user", AuthenticatedUser(id=old.id, email=old.email)),
        }
    app.dependency_overrides.clear()
    await engine.dispose()


WIZARD = {
    "full_name": "  Nia Okafor ",
    "pronouns": "she/her",
    "campus_role": "student",
    "program": "Computer Science",
    "year_of_study": "3",
    "interests": ["Technology", "Sports", "Technology"],
}


async def test_new_account_finishes_the_wizard_in_one_post(env):
    c = env["client"]
    assert (await c.get("/users/me")).status_code == 404

    r = await c.post("/users/me", json=WIZARD)
    assert r.status_code == 201, r.text
    me = r.json()
    assert me["full_name"] == "Nia Okafor"
    assert me["campus_role"] == "student" and me["year_of_study"] == "3"
    assert me["interests"] == ["Technology", "Sports"]  # de-duplicated
    assert me["onboarded_at"] is not None


async def test_existing_profile_is_sent_through_the_wizard_once(env):
    c = env["client"]
    env["as_old"]()
    me = (await c.get("/users/me")).json()
    assert me["onboarded_at"] is None and me["interests"] == []

    r = await c.patch("/users/me", json={**WIZARD, "campus_role": "staff"})
    assert r.status_code == 200, r.text
    me = r.json()
    assert me["onboarded_at"] is not None
    assert me["year_of_study"] is None  # only students have a year
    assert (await c.get("/users/me")).json()["campus_role"] == "staff"


async def test_wizard_validation(env):
    c = env["client"]
    assert (await c.post("/users/me", json={**WIZARD, "full_name": "   "})).status_code == 422
    assert (await c.post("/users/me", json={**WIZARD, "campus_role": "wizard"})).status_code == 422
    assert (await c.post("/users/me", json={**WIZARD, "interests": ["Knitting"]})).status_code == 422
    assert (await c.post("/users/me", json={**WIZARD, "year_of_study": "9"})).status_code == 422
    # Only the name is required; everything else can be skipped.
    assert (await c.post("/users/me", json={"full_name": "Sam"})).status_code == 201

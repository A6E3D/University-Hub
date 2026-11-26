from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types import HealthResponse
from backend.db_helper import Settings, get_db, get_engine, get_settings
from backend.models import Base, app_tables
from backend.routers import (
    admin_users,
    buildings,
    club_portfolio,
    clubs,
    events,
    incidents,
    map,
    map_pins,
    profile,
    signals,
    users,
)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncGenerator[None, None]:
    engine = get_engine()
    async with engine.begin() as conn:
        # An explicit table list rather than a blanket create_all(), so the
        # `auth.users` stub (Supabase owns that table) is never targeted.
        # New tables in any model module are picked up automatically, but
        # existing tables are never altered - see docs/team-plan.md §3.4.3.
        await conn.run_sync(Base.metadata.create_all, tables=app_tables())
    yield
    await engine.dispose()


app = FastAPI(title="Backend API", lifespan=lifespan)

settings = get_settings()

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(users.router)
# Abeed's profile page: /users/me/page (separate paths from users.router's /users/me).
app.include_router(profile.router)
app.include_router(buildings.router)
app.include_router(events.router)
app.include_router(map.router)
app.include_router(map_pins.router)
# clubs before club_portfolio, so `/clubs/requests/mine` is matched before
# the portfolio's `/clubs/{club_id}`.
app.include_router(clubs.router)
app.include_router(club_portfolio.router)
app.include_router(clubs.admin_router)
app.include_router(admin_users.router)
app.include_router(incidents.router)
app.include_router(incidents.admin_router)
app.include_router(signals.router)


@app.get("/health", response_model=HealthResponse)
async def health(
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> HealthResponse:
    await db.execute(text("SELECT 1"))
    return HealthResponse(status="ok", environment=settings.environment)

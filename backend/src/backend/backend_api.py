from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types import HealthResponse
from backend.db_helper import Settings, get_db, get_engine, get_settings
from backend.models import Base, app_tables
from backend.routers import buildings, users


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
app.include_router(buildings.router)


@app.get("/health", response_model=HealthResponse)
async def health(
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> HealthResponse:
    await db.execute(text("SELECT 1"))
    return HealthResponse(status="ok", environment=settings.environment)

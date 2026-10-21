from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types import HealthResponse, UserCreate, UserOut
from backend.auth import AuthenticatedUser, get_current_user
from backend.db_helper import Settings, get_db, get_engine, get_settings
from backend.models import Base, User, app_tables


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


@app.get("/health", response_model=HealthResponse)
async def health(
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> HealthResponse:
    await db.execute(text("SELECT 1"))
    return HealthResponse(status="ok", environment=settings.environment)


@app.get("/users/me", response_model=UserOut)
async def get_me(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> User:
    user = await db.get(User, current_user.id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User profile not found")
    return user


@app.post("/users/me", response_model=UserOut, status_code=status.HTTP_201_CREATED)
async def create_me(
    body: UserCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> User:
    existing = await db.get(User, current_user.id)
    if existing is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="User profile already exists")

    if current_user.email is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Token has no email claim")

    user = User(id=current_user.id, email=current_user.email, full_name=body.full_name)
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user

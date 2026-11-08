"""Profile endpoints. Owner: Mir Shabab Hasnat (see docs/team-plan.md §3.3)."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.users import UserCreate, UserOut
from backend.auth import AuthenticatedUser, get_current_user
from backend.db_helper import Settings, get_db, get_settings
from backend.deps import get_managed_club_ids
from backend.models import User

router = APIRouter(prefix="/users", tags=["users"])


def _is_listed_admin(email: str, settings: Settings) -> bool:
    return email.lower() in settings.admin_emails_list


async def _to_out(db: AsyncSession, user: User) -> UserOut:
    return UserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        manages_clubs=bool(await get_managed_club_ids(db, user)),
        created_at=user.created_at,
    )


@router.get("/me", response_model=UserOut)
async def get_me(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> UserOut:
    user = await db.get(User, current_user.id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User profile not found")

    # Promote (never demote) profiles that were created before their email
    # was added to ADMIN_EMAILS.
    if user.role != "admin" and _is_listed_admin(user.email, settings):
        user.role = "admin"
        await db.commit()
        await db.refresh(user)

    return await _to_out(db, user)


@router.post("/me", response_model=UserOut, status_code=status.HTTP_201_CREATED)
async def create_me(
    body: UserCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> UserOut:
    existing = await db.get(User, current_user.id)
    if existing is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="User profile already exists")

    if current_user.email is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Token has no email claim")

    user = User(
        id=current_user.id,
        email=current_user.email,
        full_name=body.full_name,
        role="admin" if _is_listed_admin(current_user.email, settings) else "user",
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return await _to_out(db, user)

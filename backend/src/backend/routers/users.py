"""Profile endpoints. Owner: Mir Shabab Hasnat (see docs/team-plan.md §3.3)."""

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.users import ProfileFields, UserCreate, UserOut, UserUpdate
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
        pronouns=user.pronouns,
        campus_role=user.campus_role,
        program=user.program,
        year_of_study=user.year_of_study,
        interests=user.interests or [],
        onboarded_at=user.onboarded_at,
        created_at=user.created_at,
        avatar_url=user.avatar_url,
        cover_url=user.cover_url,
    )


def _apply_profile(user: User, body: ProfileFields) -> None:
    user.pronouns = body.pronouns
    user.campus_role = body.campus_role
    user.program = body.program
    user.year_of_study = body.year_of_study
    user.interests = body.interests
    # Saving the wizard's answers is what finishes onboarding.
    user.onboarded_at = user.onboarded_at or datetime.now(UTC)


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
    _apply_profile(user, body)
    db.add(user)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        # users.id must exist in auth.users. A token can still verify after its
        # Supabase user was deleted (it's only checked against the signing key),
        # so say "sign in again" rather than failing with a 500.
        if "foreign key" in str(exc.orig).lower():
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Your sign-in is no longer valid. Sign out and sign in again.",
            ) from None
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="A profile with this email already exists"
        ) from None
    await db.refresh(user)
    return await _to_out(db, user)


@router.patch("/me", response_model=UserOut)
async def update_me(
    body: UserUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserOut:
    """The setup wizard for an existing profile, and editing your profile."""
    user = await db.get(User, current_user.id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User profile not found")
    user.full_name = body.full_name
    _apply_profile(user, body)
    await db.commit()
    await db.refresh(user)
    return await _to_out(db, user)

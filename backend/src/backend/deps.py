"""Role checks shared by every router (docs/team-plan.md §2, §5.1).

Shared file - owned by Mir Shabab Hasnat; ask before changing it.
"""

from fastapi import Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.auth import AuthenticatedUser, get_current_user
from backend.db_helper import get_db
from backend.models import Club, ClubMember, User


async def get_current_profile(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> User:
    """The caller's `users` row. Every feature endpoint should depend on this
    rather than `get_current_user`, so a user who hasn't finished onboarding
    can't act yet."""
    user = await db.get(User, current_user.id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Complete onboarding first")
    return user


async def require_admin(profile: User = Depends(get_current_profile)) -> User:
    """A general admin (`role = 'admin'`)."""
    if profile.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admins only")
    return profile


async def get_managed_club_ids(db: AsyncSession, user: User) -> set[int]:
    """Approved clubs `user` may manage: every one for a general admin,
    otherwise the ones they're an executive of - and only if a general admin
    has made them a club admin (`is_club_admin`)."""
    if user.role == "admin":
        query = select(Club.id).where(Club.status == "approved")
    elif user.is_club_admin:
        query = (
            select(Club.id)
            .join(ClubMember, ClubMember.club_id == Club.id)
            .where(
                Club.status == "approved",
                ClubMember.user_id == user.id,
                ClubMember.role == "executive",
            )
        )
    else:
        return set()

    return set((await db.scalars(query)).all())


async def ensure_can_manage_club(db: AsyncSession, user: User, club_id: int) -> None:
    """Raises 403 unless `user` may manage `club_id`."""
    if club_id not in await get_managed_club_ids(db, user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't manage this club",
        )

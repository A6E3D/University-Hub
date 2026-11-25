"""Rules for the club page redesign. Owner: Muhammad Abeed Hassan.

The one place that decides who may edit a club page, so every write endpoint
asks the same question the same way (Club page plan, section 3).
"""

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import Club, ClubMember, User


def club_not_found(club_id: int) -> HTTPException:
    # Same wording as the existing portfolio 404, so the frontend's message
    # does not change and a pending club is indistinguishable from a missing one.
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Club ID {club_id} is not in use or is unavailable.",
    )


async def get_approved_club(db: AsyncSession, club_id: int) -> Club:
    club = await db.get(Club, club_id)
    if club is None or club.status != "approved":
        raise club_not_found(club_id)
    return club


async def is_club_executive(db: AsyncSession, user: User, club_id: int) -> bool:
    membership = await db.get(ClubMember, (club_id, user.id))
    return membership is not None and membership.role == "executive"


async def require_club_executive(db: AsyncSession, user: User, club_id: int) -> Club:
    """The approved club, or 404/403. Executives of *this* club only.

    Deliberately not deps.ensure_can_manage_club: that one also lets general
    admins through (right for events), but the plan decision is that admins
    cannot edit club pages or remove photos. Hiding the buttons in the UI is
    not the protection; this check is.
    """
    club = await get_approved_club(db, club_id)
    if not await is_club_executive(db, user, club_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only this club's executives can edit its page",
        )
    return club


async def follower_count(db: AsyncSession, club_id: int) -> int:
    """Followers only (role 'member'); executives are not counted, so the
    number means "people who chose to follow"."""
    return await db.scalar(
        select(func.count())
        .select_from(ClubMember)
        .where(ClubMember.club_id == club_id, ClubMember.role == "member")
    ) or 0

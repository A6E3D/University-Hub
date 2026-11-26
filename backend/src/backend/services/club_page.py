"""Rules for the club page redesign. Owner: Muhammad Abeed Hassan.

The one place that decides who may edit a club page, so every write endpoint
asks the same question the same way (Club page plan, section 3).
"""

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.db_helper import get_settings
from backend.models import Club, ClubMember, User

# Must match BUCKET in frontend/src/features/clubs/portfolio/storage.ts and the
# bucket id in backend/sql/2026-11-24-abeed-club-media-storage.sql.
CLUB_MEDIA_BUCKET = "club-media"


def storage_prefix(folder: str) -> str:
    """Public URL prefix of a folder in the club-media bucket, e.g.
    "clubs/3" or "users/<uuid>"."""
    base = get_settings().supabase_url.rstrip("/")
    return f"{base}/storage/v1/object/public/{CLUB_MEDIA_BUCKET}/{folder}/"


def club_storage_prefix(club_id: int) -> str:
    """Public URL prefix of this club's folder in the club-media bucket."""
    return storage_prefix(f"clubs/{club_id}")


def require_storage_url(url: str | None, folder: str, field: str) -> None:
    """422 unless `url` is a file inside `folder` of the club-media bucket.

    Images are always uploaded to our bucket first, so any other link is
    refused: an image from an outside host would let that host log the IP of
    everyone who sees it, and a link into someone else's folder would show
    (and later delete) their file. None means "clear the field" and is always
    allowed.
    """
    if url is None:
        return
    prefix = storage_prefix(folder)
    rest = url[len(prefix):] if url.startswith(prefix) else ""
    if not rest or ".." in rest or "\\" in rest:
        raise HTTPException(
            status_code=422,
            detail=[
                {
                    "loc": ["body", field],
                    "msg": "Upload the image instead of linking to it",
                    "type": "value_error",
                }
            ],
        )


def require_club_storage_url(url: str | None, club_id: int, field: str) -> None:
    """422 unless `url` is a file in this club's own storage folder (logos,
    covers, gallery photos and their crops)."""
    require_storage_url(url, f"clubs/{club_id}", field)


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

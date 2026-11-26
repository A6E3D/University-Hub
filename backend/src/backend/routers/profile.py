"""Profile page (/profile). Owner: Muhammad Abeed Hassan.

Decisions (docs/profile-decisions.md):
- Private: only the signed-in user's own page, under /users/me/..., so there
  is no user id in the URL to guess.
- One GET returns everything the page shows (clubs I run, followed clubs,
  events, liked and saved photos), so the page loads in one request.
- "Your clubs": approved clubs I'm an executive of, so club leaders can jump
  to the clubs they manage. Pending requests stay on /clubs/requests.
- "Clubs you might like" uses the interests picked in onboarding, which are
  the same words as club categories (that's why the wizard collects them).
- Liked and saved photos only include photos from approved clubs, newest like
  or save first. Unliking/unsaving (same endpoints as the club page) removes
  the photo from here on the next load - the page simply reloads after.
"""

from datetime import UTC, datetime

from fastapi import APIRouter, Depends
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.clubs import ClubSummaryOut
from backend.api_types.profile import (
    ClubRef,
    EventRef,
    ProfileEventOut,
    ProfileFieldsOut,
    ProfilePageOut,
    ProfilePageUpdate,
    ProfilePhotoOut,
)
from backend.db_helper import get_db
from backend.deps import get_current_profile
from backend.models import Club, ClubMember, Event, EventSignup, User
from backend.models.club import ClubMedia, ClubMediaLike, ClubMediaSave
from backend.routers.club_portfolio import _media_out
from backend.services import clubs as club_service
from backend.services.club_page import require_storage_url

router = APIRouter(prefix="/users/me", tags=["profile"], dependencies=[Depends(get_current_profile)])

# Enough for a profile page; the club gallery itself caps at 30 per club.
PHOTO_LIMIT = 100
EVENT_LIMIT = 30
# Enough to fill a few swipes of the carousel without becoming the directory.
SUGGESTION_LIMIT = 12


def _club_ref(club: Club) -> ClubRef:
    return ClubRef(id=club.id, name=club.name, category=club.category, logo_url=club.logo_url)


async def _photos(db: AsyncSession, user: User, table: type[ClubMediaLike] | type[ClubMediaSave]) -> list[ProfilePhotoOut]:
    """Liked or saved photos (same shape for both), newest reaction first."""
    rows = (
        await db.execute(
            select(ClubMedia, Club, Event)
            .join(table, table.media_id == ClubMedia.id)
            .join(Club, Club.id == ClubMedia.club_id)
            .outerjoin(Event, Event.id == ClubMedia.event_id)
            .where(table.user_id == user.id, Club.status == "approved")
            .order_by(table.created_at.desc(), ClubMedia.id.desc())
            .limit(PHOTO_LIMIT)
        )
    ).all()
    # Like counts and my liked/saved flags, from the club page's helper, so
    # the viewer shows the same hearts and bookmarks everywhere.
    with_reactions = await _media_out(db, [media for media, _, _ in rows], user)
    return [
        ProfilePhotoOut(
            **out.model_dump(),
            club=_club_ref(club),
            event=EventRef(id=event.id, title=event.title, start_time=event.start_time) if event else None,
        )
        for out, (_, club, event) in zip(with_reactions, rows, strict=True)
    ]


async def _events(db: AsyncSession, user: User) -> list[ProfileEventOut]:
    """Upcoming and live events from clubs I follow, plus events I said I'm
    going to (from any club)."""
    followed = set(
        (
            await db.scalars(
                select(ClubMember.club_id).where(ClubMember.user_id == user.id, ClubMember.role == "member")
            )
        ).all()
    )
    going = set((await db.scalars(select(EventSignup.event_id).where(EventSignup.user_id == user.id))).all())
    if not followed and not going:
        return []
    now = datetime.now(UTC)
    rows = (
        await db.execute(
            select(Event, Club)
            .join(Club, Club.id == Event.club_id)
            .where(
                Club.status == "approved",
                # Cancelled and draft events aren't "what's on for me".
                Event.status == "published",
                Event.end_time > now,
                or_(Event.club_id.in_(followed), Event.id.in_(going)),
            )
            .order_by(Event.start_time)
            .limit(EVENT_LIMIT)
        )
    ).all()
    # Card picture: first tagged club photo per event, else the poster.
    first_photo: dict[int, str] = {}
    ids = [event.id for event, _ in rows]
    if ids:
        for event_id, url in (
            await db.execute(
                select(ClubMedia.event_id, ClubMedia.url)
                .where(ClubMedia.event_id.in_(ids))
                .order_by(ClubMedia.event_id, ClubMedia.sort_order, ClubMedia.id)
            )
        ).all():
            first_photo.setdefault(event_id, url)
    return [
        ProfileEventOut(
            id=event.id,
            title=event.title,
            start_time=event.start_time,
            end_time=event.end_time,
            location_text=event.location_text,
            image_url=first_photo.get(event.id, event.poster_url),
            club=_club_ref(club),
            going=event.id in going,
            from_followed_club=club.id in followed,
        )
        for event, club in rows
    ]


def _suggested(cards: list[ClubSummaryOut], user: User) -> list[ClubSummaryOut]:
    """Clubs I might like: approved, not followed and not run by me, in one of
    my interest categories, most followed first. With no interests picked (or
    none matching), the most followed clubs overall - a sensible default for a
    new student, and never an empty row just because a profile is new."""
    cards = [c for c in cards if not c.is_following and not c.is_executive]
    interests = set(user.interests or [])
    matching = [c for c in cards if c.category in interests]
    picks = matching or cards
    picks.sort(key=lambda c: (-c.follower_count, c.name))
    return picks[:SUGGESTION_LIMIT]


@router.get("/page", response_model=ProfilePageOut)
async def get_profile_page(
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> ProfilePageOut:
    # Every approved club as a card for me, loaded once and shared by "Your
    # clubs" and the suggestions (is_executive / is_following are per viewer).
    cards = await club_service.list_approved_clubs(db, None, None, viewer=profile)
    return ProfilePageOut(
        managing=sorted((c for c in cards if c.is_executive), key=lambda c: c.name.lower()),
        following=await club_service.list_approved_clubs(db, None, None, viewer=profile, following_only=True),
        suggested=_suggested(cards, profile),
        events=await _events(db, profile),
        liked=await _photos(db, profile, ClubMediaLike),
        saved=await _photos(db, profile, ClubMediaSave),
    )


@router.patch("/page", response_model=ProfileFieldsOut)
async def update_profile_page(
    body: ProfilePageUpdate,
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> ProfileFieldsOut:
    # Partial update: only what was sent; null/"" clears.
    changes = body.model_dump(exclude_unset=True)
    # Pictures must be files the user uploaded into their own folder
    # (users/<id>/ in the club-media bucket), never outside links.
    for field, value in changes.items():
        require_storage_url(value, f"users/{profile.id}", field)
    for field, value in changes.items():
        setattr(profile, field, value)
    await db.commit()
    return ProfileFieldsOut(avatar_url=profile.avatar_url, cover_url=profile.cover_url)

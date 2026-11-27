"""Club portfolio page (US-3.6) and the club page redesign.

Owner: Muhammad Abeed Hassan since 2026-11-24 (originally Harris Massroor).
Full reasoning for every decision: docs/club-page-decisions.md.

Key decisions in this file:
- Follow replaced Join. A `club_members` row with role 'member' is a
  follower, so no new table and no data migration were needed.
- Follow/unfollow are idempotent: repeating them returns the current state
  instead of an error, so double-clicks and retries never look like failures.
- Executives can't follow or unfollow their own club: they see "Edit page"
  instead, and unfollowing would delete their executive row.
- Every write (page edit, gallery) goes through
  services.club_page.require_club_executive. General admins are refused on
  purpose - only the club's own executives edit its page.
- Writes return the updated resource, so the frontend replaces its state in
  one step instead of re-fetching or merging.
- The old /join routes stay as aliases until the frontend uses /follow.
"""

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.club_portfolio import (
    ClubEventRefOut,
    ClubExecutiveOut,
    ClubMediaCreate,
    ClubMediaOut,
    ClubMediaUpdate,
    ClubMemberOut,
    ClubMembershipOut,
    ClubPageUpdate,
    ClubPortfolioOut,
    FollowOut,
    MediaReactionOut,
)
from backend.db_helper import get_db
from backend.deps import get_current_profile, require_admin
from backend.models import Club, ClubMember, Event, User
from backend.models.club import CLUB_MEDIA_LIMIT, ClubMedia, ClubMediaLike, ClubMediaSave
from backend.services import club_page

# Photos shown in the gallery before "View all". 6 (was 4) = two full rows of
# the mosaic layout (1+2+1, 1+1+2 in a 4-column grid), Abeed's reference look.
# One row of 4 (Abeed, 2026-11-25: "4 pictures in a row, the rest with View all").
GALLERY_PREVIEW_SIZE = 4

router = APIRouter(
    prefix="/clubs",
    tags=["club portfolio"],
    dependencies=[Depends(get_current_profile)],
)


async def _get_club_members(
    db: AsyncSession,
    club_id: int,
) -> list[ClubMemberOut]:
    rows = (
        await db.execute(
            select(
                ClubMember.user_id,
                User.full_name,
                ClubMember.role,
                ClubMember.title,
                ClubMember.joined_on,
            )
            .join(User, User.id == ClubMember.user_id)
            .where(ClubMember.club_id == club_id)
            .order_by(ClubMember.joined_on, User.full_name)
        )
    ).all()
    return [
        ClubMemberOut(
            user_id=user_id,
            full_name=full_name,
            role=role,
            title=title,
            joined_on=joined_on,
        )
        for user_id, full_name, role, title, joined_on in rows
    ]


@router.get("/{club_id}", response_model=ClubPortfolioOut)
async def get_club_portfolio(
    club_id: int,
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> ClubPortfolioOut:
    club = await db.get(Club, club_id)
    if club is None or (
        club.status != "approved"
        and club.requested_by != profile.id
        and profile.role != "admin"
    ):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Club ID {club_id} is not in use or is unavailable.",
        )

    members = await _get_club_members(db, club_id)
    membership = await db.get(ClubMember, (club_id, profile.id))
    is_executive = membership is not None and membership.role == "executive"
    # Only executives of an approved club edit; general admins never do.
    can_edit = is_executive and club.status == "approved"

    now = datetime.now(UTC)
    # Upcoming keeps cancelled events (shown crossed out) and carries time and
    # place; drafts are never public.
    upcoming_rows = (
        await db.execute(
            select(
                Event.id,
                Event.title,
                Event.start_time,
                Event.end_time,
                Event.location_text,
                Event.status,
                Event.poster_url,
            )
            .where(
                Event.club_id == club_id,
                Event.status.in_(("published", "cancelled")),
                Event.end_time > now,
            )
            .order_by(Event.start_time)
        )
    ).all()
    # Past: published only (a cancelled event never happened, so it has no
    # photos to show), and date + photo count only.
    past_rows = (
        await db.execute(
            select(Event.id, Event.title, Event.start_time, Event.poster_url)
            .where(
                Event.club_id == club_id,
                Event.status == "published",
                Event.end_time <= now,
            )
            .order_by(Event.start_time.desc())
        )
    ).all()

    photos_per_event = dict(
        (
            await db.execute(
                select(ClubMedia.event_id, func.count())
                .where(ClubMedia.club_id == club_id, ClubMedia.event_id.is_not(None))
                .group_by(ClubMedia.event_id)
            )
        ).all()
    )
    # First photo per event, in gallery order. Ordered by event then gallery
    # order, so the first row seen for each event is its cover photo.
    first_photo: dict[int, str] = {}
    for tagged_event_id, url in (
        await db.execute(
            select(ClubMedia.event_id, ClubMedia.url)
            .where(ClubMedia.club_id == club_id, ClubMedia.event_id.is_not(None))
            .order_by(ClubMedia.event_id, ClubMedia.sort_order, ClubMedia.id)
        )
    ).all():
        first_photo.setdefault(tagged_event_id, url)

    photo_count = await db.scalar(
        select(func.count()).select_from(ClubMedia).where(ClubMedia.club_id == club_id)
    ) or 0
    preview = (
        await db.scalars(
            _gallery_query(club_id).limit(GALLERY_PREVIEW_SIZE)
        )
    ).all()

    return ClubPortfolioOut(
        id=club.id,
        name=club.name,
        description=club.description,
        category=club.category,
        status=club.status,
        ratified_on=club.ratified_on,
        executives=[
            ClubExecutiveOut(
                user_id=member.user_id,
                full_name=member.full_name,
                title=member.title,
            )
            for member in members
            if member.role == "executive"
        ],
        # Followers are never listed by name (privacy: following a faith or
        # identity club can be personal; docs/club-page-decisions.md). The new
        # page is live and no longer reads this list, so it now carries the
        # executives only; the field stays so older clients don't break.
        members=[member for member in members if member.role == "executive"],
        member_count=len(members),
        is_member=membership is not None,
        upcoming_events=[
            ClubEventRefOut(
                id=event_id,
                title=title,
                start_time=start_time,
                end_time=end_time,
                location_text=location_text,
                status=event_status,
                photo_count=photos_per_event.get(event_id, 0),
                image_url=first_photo.get(event_id, poster_url),
            )
            for event_id, title, start_time, end_time, location_text, event_status, poster_url in upcoming_rows
        ],
        past_events=[
            ClubEventRefOut(
                id=event_id,
                title=title,
                start_time=start_time,
                photo_count=photos_per_event.get(event_id, 0),
                image_url=first_photo.get(event_id, poster_url),
            )
            for event_id, title, start_time, poster_url in past_rows
        ],
        logo_url=club.logo_url,
        cover_url=club.cover_url,
        cover_color=club.cover_color,
        about=club.about,
        instagram_url=club.instagram_url,
        facebook_url=club.facebook_url,
        contact_email=(
            club.contact_email if club.contact_email_public or is_executive else None
        ),
        contact_email_public=club.contact_email_public,
        follower_count=sum(1 for member in members if member.role == "member"),
        is_following=membership is not None and membership.role == "member",
        can_edit=can_edit,
        gallery_preview=await _media_out(db, list(preview), profile),
        photo_count=photo_count,
    )


def _gallery_query(club_id: int, event_id: int | None = None):
    """Gallery order: sort_order, then oldest first. One definition so the
    preview strip and "View all" always agree."""
    query = (
        select(ClubMedia)
        .where(ClubMedia.club_id == club_id)
        .order_by(ClubMedia.sort_order, ClubMedia.id)
    )
    if event_id is not None:
        query = query.where(ClubMedia.event_id == event_id)
    return query


async def _media_out(db: AsyncSession, photos: list[ClubMedia], viewer: User) -> list[ClubMediaOut]:
    """Photos plus their like count and the viewer's own like/save, in three
    small queries for the whole list (not three per photo)."""
    ids = [photo.id for photo in photos]
    if not ids:
        return []
    counts = dict(
        (
            await db.execute(
                select(ClubMediaLike.media_id, func.count())
                .where(ClubMediaLike.media_id.in_(ids))
                .group_by(ClubMediaLike.media_id)
            )
        ).all()
    )
    liked = set(
        (
            await db.scalars(
                select(ClubMediaLike.media_id).where(
                    ClubMediaLike.media_id.in_(ids), ClubMediaLike.user_id == viewer.id
                )
            )
        ).all()
    )
    saved = set(
        (
            await db.scalars(
                select(ClubMediaSave.media_id).where(
                    ClubMediaSave.media_id.in_(ids), ClubMediaSave.user_id == viewer.id
                )
            )
        ).all()
    )
    return [
        ClubMediaOut.model_validate(photo).model_copy(
            update={
                "like_count": counts.get(photo.id, 0),
                "liked_by_me": photo.id in liked,
                "saved_by_me": photo.id in saved,
            }
        )
        for photo in photos
    ]


async def _follow_state(db: AsyncSession, club_id: int, user: User) -> FollowOut:
    membership = await db.get(ClubMember, (club_id, user.id))
    return FollowOut(
        is_following=membership is not None and membership.role == "member",
        follower_count=await club_page.follower_count(db, club_id),
    )


# --- Follow -----------------------------------------------------------------
# Both directions are idempotent (following twice or unfollowing when not
# following just returns the current state). A double-click or a retry after a
# dropped response then can't show the user an error for something that worked.


@router.post("/{club_id}/follow", response_model=FollowOut)
async def follow_club(
    club_id: int,
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> FollowOut:
    await club_page.get_approved_club(db, club_id)
    membership = await db.get(ClubMember, (club_id, profile.id))
    if membership is not None and membership.role == "executive":
        # Executives see "Edit page" instead of Follow; they are not followers.
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Executives run this club and can't follow it",
        )
    if membership is None:
        db.add(ClubMember(club_id=club_id, user_id=profile.id, role="member"))
        try:
            await db.commit()
        except IntegrityError:
            # Two requests raced; the other one created the row. Same outcome.
            await db.rollback()
    return await _follow_state(db, club_id, profile)


@router.delete("/{club_id}/follow", response_model=FollowOut)
async def unfollow_club(
    club_id: int,
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> FollowOut:
    await club_page.get_approved_club(db, club_id)
    membership = await db.get(ClubMember, (club_id, profile.id))
    if membership is not None and membership.role == "executive":
        # Otherwise an executive could delete their own executive row and
        # lock the club out of its page.
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Executives can't unfollow their own club",
        )
    if membership is not None:
        await db.delete(membership)
        await db.commit()
    return await _follow_state(db, club_id, profile)


# --- Page editing (executives only) ----------------------------------------


@router.patch("/{club_id}/page", response_model=ClubPortfolioOut)
async def update_club_page(
    club_id: int,
    body: ClubPageUpdate,
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> ClubPortfolioOut:
    club = await club_page.require_club_executive(db, profile, club_id)
    # Partial update: only the fields the client actually sent. An explicit
    # null (or "") clears a field; leaving it out keeps it.
    changes = body.model_dump(exclude_unset=True)
    if "description" in changes and changes["description"] is None:
        # The card blurb is required (NOT NULL); it can be changed, not removed.
        raise HTTPException(
            status_code=422,
            detail=[
                {
                    "loc": ["body", "description"],
                    "msg": "A short description is required",
                    "type": "value_error",
                }
            ],
        )
    if "contact_email_public" in changes and changes["contact_email_public"] is None:
        changes.pop("contact_email_public")
    for field in ("logo_url", "cover_url"):
        if field in changes:
            club_page.require_club_storage_url(changes[field], club_id, field)
    for field, value in changes.items():
        setattr(club, field, value)
    await db.commit()
    # Return the whole page so the frontend can replace its state in one go
    # instead of merging the patch itself.
    return await get_club_portfolio(club_id, profile, db)


# --- Gallery ----------------------------------------------------------------


async def _get_club_event_id(db: AsyncSession, club_id: int, event_id: int | None) -> int | None:
    """A photo can only be tagged to one of this club's own events."""
    if event_id is None:
        return None
    event = await db.get(Event, event_id)
    if event is None or event.club_id != club_id:
        raise HTTPException(
            status_code=422,
            detail=[
                {
                    "loc": ["body", "event_id"],
                    "msg": "Pick one of this club's events",
                    "type": "value_error",
                }
            ],
        )
    return event_id


async def _get_club_media(db: AsyncSession, club_id: int, media_id: int) -> ClubMedia:
    media = await db.get(ClubMedia, media_id)
    # 404 (not 403) for another club's photo, so ids can't be probed.
    if media is None or media.club_id != club_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Photo not found")
    return media


@router.get("/{club_id}/media", response_model=list[ClubMediaOut])
async def list_club_media(
    club_id: int,
    event_id: int | None = Query(default=None),
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> list[ClubMediaOut]:
    await club_page.get_approved_club(db, club_id)
    rows = (await db.scalars(_gallery_query(club_id, event_id))).all()
    return await _media_out(db, list(rows), profile)


@router.post(
    "/{club_id}/media",
    response_model=ClubMediaOut,
    status_code=status.HTTP_201_CREATED,
)
async def add_club_media(
    club_id: int,
    body: ClubMediaCreate,
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> ClubMediaOut:
    await club_page.require_club_executive(db, profile, club_id)
    club_page.require_club_storage_url(body.url, club_id, "url")
    count, last_order = (
        await db.execute(
            select(func.count(ClubMedia.id), func.max(ClubMedia.sort_order)).where(
                ClubMedia.club_id == club_id
            )
        )
    ).one()
    if count >= CLUB_MEDIA_LIMIT:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A club can have at most {CLUB_MEDIA_LIMIT} photos. Delete one first.",
        )
    media = ClubMedia(
        club_id=club_id,
        url=body.url,
        caption=body.caption,
        event_id=await _get_club_event_id(db, club_id, body.event_id),
        # New photos go to the end of the gallery.
        sort_order=(last_order or 0) + 1 if count else 0,
        created_by=profile.id,
    )
    db.add(media)
    await db.commit()
    await db.refresh(media)
    return (await _media_out(db, [media], profile))[0]


@router.patch("/{club_id}/media/{media_id}", response_model=ClubMediaOut)
async def update_club_media(
    club_id: int,
    media_id: int,
    body: ClubMediaUpdate,
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> ClubMediaOut:
    await club_page.require_club_executive(db, profile, club_id)
    media = await _get_club_media(db, club_id, media_id)
    changes = body.model_dump(exclude_unset=True)
    if "url" in changes:
        # Cropped version of the same photo (see ClubMediaUpdate). Same rule
        # as adding a photo: only a file in this club's storage folder.
        club_page.require_club_storage_url(changes["url"], club_id, "url")
        media.url = changes["url"]
    if "caption" in changes:
        media.caption = changes["caption"]
    if "event_id" in changes:
        media.event_id = await _get_club_event_id(db, club_id, changes["event_id"])
    await db.commit()
    await db.refresh(media)
    return (await _media_out(db, [media], profile))[0]


@router.delete("/{club_id}/media/{media_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_club_media(
    club_id: int,
    media_id: int,
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> Response:
    # Executives only. General admins are refused on purpose for now (plan,
    # open item: admin photo removal may be added later).
    await club_page.require_club_executive(db, profile, club_id)
    media = await _get_club_media(db, club_id, media_id)
    await db.delete(media)
    await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- Legacy Join routes ------------------------------------------------------
# Kept as aliases until the frontend uses /follow; same rows, older response.


@router.post(
    "/{club_id}/join",
    response_model=ClubMembershipOut,
    status_code=status.HTTP_201_CREATED,
)
async def join_club(
    club_id: int,
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> ClubMembershipOut:
    club = await db.get(Club, club_id)
    if club is None or club.status != "approved":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Club ID {club_id} is not in use or is unavailable.",
        )

    if await db.get(ClubMember, (club_id, profile.id)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Already a member",
        )

    db.add(ClubMember(club_id=club_id, user_id=profile.id, role="member"))
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Already a member",
        ) from None

    members = await _get_club_members(db, club_id)
    return ClubMembershipOut(member_count=len(members), members=members)


@router.delete(
    "/{club_id}/join",
    response_model=ClubMembershipOut,
)
async def leave_club(
    club_id: int,
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> ClubMembershipOut:
    club = await db.get(Club, club_id)
    if club is None or club.status != "approved":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Club ID {club_id} is not in use or is unavailable.",
        )

    membership = await db.get(ClubMember, (club_id, profile.id))
    if membership is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Not a member",
        )
    if membership.role == "executive":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Executives cannot leave through this action",
        )

    await db.delete(membership)
    await db.commit()

    members = await _get_club_members(db, club_id)
    return ClubMembershipOut(member_count=len(members), members=members)


@router.delete(
    "/{club_id}/members/{member_user_id}",
    response_model=ClubMembershipOut,
)
async def remove_club_member(
    club_id: int,
    member_user_id: uuid.UUID,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> ClubMembershipOut:
    club = await db.get(Club, club_id)
    if club is None or club.status != "approved":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Club ID {club_id} is not in use or is unavailable.",
        )

    membership = await db.get(ClubMember, (club_id, member_user_id))
    if membership is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="That user is not a member of this club.",
        )
    if membership.role == "executive":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Executives cannot be removed through the member removal action.",
        )

    await db.delete(membership)
    await db.commit()

    members = await _get_club_members(db, club_id)
    return ClubMembershipOut(member_count=len(members), members=members)


# --- Likes and saves (any signed-in user) --------------------------------------
# Instagram-style. Idempotent like Follow: liking twice or unliking something
# not liked just returns the current state, so double-taps can't error or
# double count. Anyone who can see the club page can react; no executive check.


async def _reaction(db: AsyncSession, club_id: int, media_id: int, user: User) -> MediaReactionOut:
    out = (await _media_out(db, [await _get_club_media(db, club_id, media_id)], user))[0]
    return MediaReactionOut(
        media_id=out.id, like_count=out.like_count, liked_by_me=out.liked_by_me, saved_by_me=out.saved_by_me
    )


async def _set_reaction(
    db: AsyncSession, club_id: int, media_id: int, user: User, model: type, on: bool
) -> MediaReactionOut:
    await club_page.get_approved_club(db, club_id)
    await _get_club_media(db, club_id, media_id)
    existing = await db.get(model, (media_id, user.id))
    if on and existing is None:
        db.add(model(media_id=media_id, user_id=user.id))
        try:
            await db.commit()
        except IntegrityError:
            await db.rollback()  # a parallel request already added it: same outcome
    elif not on and existing is not None:
        await db.delete(existing)
        await db.commit()
    return await _reaction(db, club_id, media_id, user)


@router.post("/{club_id}/media/{media_id}/like", response_model=MediaReactionOut)
async def like_media(
    club_id: int, media_id: int, profile: User = Depends(get_current_profile), db: AsyncSession = Depends(get_db)
) -> MediaReactionOut:
    return await _set_reaction(db, club_id, media_id, profile, ClubMediaLike, True)


@router.delete("/{club_id}/media/{media_id}/like", response_model=MediaReactionOut)
async def unlike_media(
    club_id: int, media_id: int, profile: User = Depends(get_current_profile), db: AsyncSession = Depends(get_db)
) -> MediaReactionOut:
    return await _set_reaction(db, club_id, media_id, profile, ClubMediaLike, False)


@router.post("/{club_id}/media/{media_id}/save", response_model=MediaReactionOut)
async def save_media(
    club_id: int, media_id: int, profile: User = Depends(get_current_profile), db: AsyncSession = Depends(get_db)
) -> MediaReactionOut:
    return await _set_reaction(db, club_id, media_id, profile, ClubMediaSave, True)


@router.delete("/{club_id}/media/{media_id}/save", response_model=MediaReactionOut)
async def unsave_media(
    club_id: int, media_id: int, profile: User = Depends(get_current_profile), db: AsyncSession = Depends(get_db)
) -> MediaReactionOut:
    return await _set_reaction(db, club_id, media_id, profile, ClubMediaSave, False)

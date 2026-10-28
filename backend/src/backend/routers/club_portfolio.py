"""Read-only club portfolio endpoint for US-3.6. Owner: Harris Massroor."""

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.club_portfolio import (
    ClubEventRefOut,
    ClubExecutiveOut,
    ClubMemberOut,
    ClubMembershipOut,
    ClubPortfolioOut,
)
from backend.db_helper import get_db
from backend.deps import get_current_profile, require_admin
from backend.models import Club, ClubMember, Event, User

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

    now = datetime.now(UTC)
    event_columns = (Event.id, Event.title, Event.start_time)
    upcoming_rows = (
        await db.execute(
            select(*event_columns)
            .where(
                Event.club_id == club_id,
                Event.status == "published",
                Event.end_time > now,
            )
            .order_by(Event.start_time)
        )
    ).all()
    past_rows = (
        await db.execute(
            select(*event_columns)
            .where(
                Event.club_id == club_id,
                Event.status == "published",
                Event.end_time <= now,
            )
            .order_by(Event.start_time.desc())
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
        members=members,
        member_count=len(members),
        is_member=membership is not None,
        upcoming_events=[
            ClubEventRefOut(id=event_id, title=title, start_time=start_time)
            for event_id, title, start_time in upcoming_rows
        ],
        past_events=[
            ClubEventRefOut(id=event_id, title=title, start_time=start_time)
            for event_id, title, start_time in past_rows
        ],
    )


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

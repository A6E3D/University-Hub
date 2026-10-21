"""Read-only club portfolio endpoint for US-3.6. Owner: Harris Massroor."""

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.club_portfolio import (
    ClubEventRefOut,
    ClubExecutiveOut,
    ClubPortfolioOut,
)
from backend.db_helper import get_db
from backend.deps import get_current_profile
from backend.models import Club, ClubMember, Event, User

router = APIRouter(
    prefix="/clubs",
    tags=["club portfolio"],
    dependencies=[Depends(get_current_profile)],
)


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
            detail="Club not found",
        )

    executive_rows = (
        await db.execute(
            select(ClubMember.user_id, User.full_name, ClubMember.title)
            .join(User, User.id == ClubMember.user_id)
            .where(
                ClubMember.club_id == club_id,
                ClubMember.role == "executive",
            )
            .order_by(ClubMember.joined_on)
        )
    ).all()
    member_count = await db.scalar(
        select(func.count())
        .select_from(ClubMember)
        .where(ClubMember.club_id == club_id)
    )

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
            ClubExecutiveOut(user_id=user_id, full_name=full_name, title=title)
            for user_id, full_name, title in executive_rows
        ],
        member_count=member_count or 0,
        upcoming_events=[
            ClubEventRefOut(id=event_id, title=title, start_time=start_time)
            for event_id, title, start_time in upcoming_rows
        ],
        past_events=[
            ClubEventRefOut(id=event_id, title=title, start_time=start_time)
            for event_id, title, start_time in past_rows
        ],
    )

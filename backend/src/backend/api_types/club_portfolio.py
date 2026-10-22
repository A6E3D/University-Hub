"""Club portfolio response schemas for US-3.6. Owner: Harris Massroor."""

from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class ClubExecutiveOut(BaseModel):
    user_id: UUID
    full_name: str
    title: str | None


class ClubMemberOut(BaseModel):
    user_id: UUID
    full_name: str
    role: str
    title: str | None
    joined_on: datetime


class ClubEventRefOut(BaseModel):
    id: int
    title: str
    start_time: datetime


class ClubPortfolioOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str
    category: str
    status: str
    ratified_on: date | None
    executives: list[ClubExecutiveOut]
    members: list[ClubMemberOut]
    member_count: int
    is_member: bool
    upcoming_events: list[ClubEventRefOut]
    past_events: list[ClubEventRefOut]


class ClubMembershipOut(BaseModel):
    member_count: int
    members: list[ClubMemberOut]

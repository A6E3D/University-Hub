"""Club request / directory schemas (US-3.4) - docs/team-plan.md §5.3. Owner: Muhammad Abeed Hassan."""

import re
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, Field, StringConstraints, field_validator
from pydantic_core import PydanticCustomError

ClubCategory = Literal[
    "Academic", "Cultural", "Sports", "Arts", "Technology", "Social", "Volunteer", "Other"
]
ClubStatus = Literal["pending", "approved", "rejected"]

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class ExecutiveIn(BaseModel):
    email: str
    title: Annotated[str, StringConstraints(strip_whitespace=True, max_length=60)] = ""

    @field_validator("email")
    @classmethod
    def _normalise_email(cls, v: str) -> str:
        v = v.strip().lower()
        if not _EMAIL_RE.match(v):
            raise PydanticCustomError("invalid_email", "Enter a valid email address")
        return v


class ClubRequestCreate(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=80)]
    description: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
    category: ClubCategory
    executives: list[ExecutiveIn] = Field(min_length=1, max_length=20)


class RejectBody(BaseModel):
    reason: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class UserRef(BaseModel):
    id: UUID
    full_name: str
    email: str


class ExecutiveOut(BaseModel):
    user_id: UUID
    full_name: str
    email: str
    title: str | None


class ClubRequestOut(BaseModel):
    id: int
    name: str
    category: str
    description: str
    status: ClubStatus
    rejection_reason: str | None
    # None once the requester's account is deleted (FK is SET NULL).
    requested_by: UserRef | None
    executives: list[ExecutiveOut]
    created_at: datetime
    # Added later (additive, per the contract rule): who made the decision and
    # when. Both are None while the request is pending. The DB columns
    # (clubs.reviewed_by / reviewed_at) already existed and were already set
    # on approve/reject; they just weren't exposed.
    reviewed_by: UserRef | None = None
    reviewed_at: datetime | None = None


class ClubSummaryOut(BaseModel):
    id: int
    name: str
    category: str
    description: str
    member_count: int
    executive_count: int
    # Club page redesign (additive): the directory card shows the cover
    # (image, else chosen colour, else category colour) and logo, and a
    # "Following" tag. follower_count excludes executives, unlike member_count.
    logo_url: str | None = None
    cover_url: str | None = None
    cover_color: str | None = None
    follower_count: int = 0
    is_following: bool = False
    # Directory redesign (additive): executives of a club see "You run this"
    # instead of a Follow button on its card, and "Newest" sorting needs the
    # club's creation time.
    is_executive: bool = False
    created_at: datetime | None = None

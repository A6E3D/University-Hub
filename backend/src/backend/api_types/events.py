"""Event schemas - must match the EventCard / EventDetail contract in §5.2. Owner: Borhan Uddin (see docs/team-plan.md §3.3).

EventCard / EventDetail are consumed by other people (the map, the club
portfolio), so only ever ADD fields here - never rename or remove one.
"""

from datetime import UTC, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints, field_validator

EventStatus = Literal["draft", "published", "cancelled"]

RequiredText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class ClubRef(BaseModel):
    id: int
    name: str


class EventCard(BaseModel):
    """One event in a list (US-1.1A) - also reused by the map and the club portfolio."""

    id: int
    title: str
    poster_url: str | None
    start_time: datetime
    end_time: datetime
    location_text: str
    building_name: str | None
    cost: float
    is_free: bool
    is_happening_now: bool
    attendee_count: int
    # None for an event a student posted without a club (POST /events/student).
    club: ClubRef | None


class EventDetail(EventCard):
    description: str
    free_food: bool
    what_to_bring: str | None
    building_id: int | None
    latitude: float | None
    longitude: float | None
    status: EventStatus
    can_manage: bool


class EventWrite(BaseModel):
    """Body of POST /events and PUT /events/{id}.

    Field-level rules live here, so a bad value comes back as a 422 that points
    at the field (`loc: ["body", "<field>"]`), which the event form highlights.
    Rules that need the database or the current time (building exists, start
    not in the past, caller manages the club) are checked in services/events.py
    and reported in the same 422 shape.
    """

    club_id: int
    title: RequiredText
    description: RequiredText
    start_time: datetime
    end_time: datetime
    cost: Decimal = Field(default=Decimal("0"), ge=0, max_digits=8, decimal_places=2)
    poster_url: str | None = None
    free_food: bool = False
    what_to_bring: str | None = None
    location_text: RequiredText
    building_id: int | None = None

    @field_validator("start_time", "end_time")
    @classmethod
    def _assume_utc(cls, value: datetime) -> datetime:
        # The frontend sends ISO strings with an offset; treat a bare
        # timestamp as UTC rather than rejecting it.
        return value if value.tzinfo else value.replace(tzinfo=UTC)

    @field_validator("end_time")
    @classmethod
    def _end_after_start(cls, value: datetime, info) -> datetime:
        start = info.data.get("start_time")
        if start is not None and value <= start:
            raise ValueError("End time must be after the start time")
        return value

    @field_validator("poster_url", "what_to_bring", mode="before")
    @classmethod
    def _blank_to_none(cls, value: object) -> object:
        if isinstance(value, str):
            value = value.strip()
            return value or None
        return value

    @field_validator("poster_url")
    @classmethod
    def _poster_is_web_url(cls, value: str | None) -> str | None:
        if value is not None and not value.startswith(("http://", "https://")):
            raise ValueError("Poster URL must start with http:// or https://")
        return value


# Same box as the frontend's CAMPUS_BOUNDS and the pin / incident checks.
CAMPUS_LAT, CAMPUS_LNG, CAMPUS_PAD = 52.1324, -106.634, 0.02


class StudentEventWrite(BaseModel):
    """Body of POST /events/student: any student saying "something's happening
    here". No club, no cost or poster; the map pin is required, the building
    and location text are optional."""

    title: RequiredText
    description: RequiredText
    start_time: datetime
    end_time: datetime
    latitude: float
    longitude: float
    building_id: int | None = None
    location_text: str | None = None

    @field_validator("start_time", "end_time")
    @classmethod
    def _assume_utc(cls, value: datetime) -> datetime:
        return value if value.tzinfo else value.replace(tzinfo=UTC)

    @field_validator("end_time")
    @classmethod
    def _end_after_start(cls, value: datetime, info) -> datetime:
        start = info.data.get("start_time")
        if start is not None and value <= start:
            raise ValueError("End time must be after the start time")
        return value

    @field_validator("location_text", mode="before")
    @classmethod
    def _blank_to_none(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip() or None
        return value

    @field_validator("latitude")
    @classmethod
    def _lat_on_campus(cls, value: float) -> float:
        if abs(value - CAMPUS_LAT) > CAMPUS_PAD:
            raise ValueError("Pick a spot on campus")
        return value

    @field_validator("longitude")
    @classmethod
    def _lng_on_campus(cls, value: float) -> float:
        if abs(value - CAMPUS_LNG) > CAMPUS_PAD:
            raise ValueError("Pick a spot on campus")
        return value

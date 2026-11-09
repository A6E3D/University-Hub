"""Incident schemas - §5.4. Owner: Mir Shabab Hasnat (see docs/team-plan.md §3.3)."""

from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Literal

from pydantic import BaseModel, Field, field_validator

Severity = Literal["low", "medium", "high"]

# Same box the frontend bounds the map to (frontend/src/lib/campus.ts).
CAMPUS_LAT, CAMPUS_LNG = 52.1324, -106.634
CAMPUS_RADIUS_DEG = 0.02

# Tolerate small client/server clock differences on "not in the future".
CLOCK_SKEW = timedelta(minutes=5)


def incident_reference(report_id: int) -> str:
    return f"INC-{report_id:06d}"


class IncidentCategoryOut(BaseModel):
    id: int
    name: str
    is_dangerous: bool

    model_config = {"from_attributes": True}


class IncidentCreate(BaseModel):
    occurred_at: datetime
    category_id: int
    severity: Severity
    description: str = Field(min_length=10, max_length=2000)
    latitude: float
    longitude: float
    building_id: int | None = None
    location_text: str | None = Field(default=None, max_length=200)
    is_anonymous: bool = False
    # "quick" = dropped straight from the map dashboard, "form" = full report page.
    report_type: Literal["quick", "form"] = "form"

    @field_validator("occurred_at")
    @classmethod
    def not_in_future(cls, value: datetime) -> datetime:
        if value.tzinfo is None:
            value = value.replace(tzinfo=UTC)
        if value > datetime.now(UTC) + CLOCK_SKEW:
            raise ValueError("Incident time can't be in the future")
        return value

    @field_validator("description", mode="before")
    @classmethod
    def strip_description(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @field_validator("location_text")
    @classmethod
    def blank_location_is_none(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return value.strip() or None

    @field_validator("latitude")
    @classmethod
    def latitude_on_campus(cls, value: float) -> float:
        if abs(value - CAMPUS_LAT) > CAMPUS_RADIUS_DEG:
            raise ValueError("Location must be on campus")
        return value

    @field_validator("longitude")
    @classmethod
    def longitude_on_campus(cls, value: float) -> float:
        if abs(value - CAMPUS_LNG) > CAMPUS_RADIUS_DEG:
            raise ValueError("Location must be on campus")
        return value


class IncidentCreated(BaseModel):
    id: int
    reference: str
    moderation_status: str


class MyIncidentOut(BaseModel):
    """One of the caller's own reports (GET /incidents/mine)."""

    id: int
    reference: str
    category: str
    severity: Severity
    reported_severity: Severity
    description: str
    occurred_at: datetime
    location_text: str | None
    building_name: str | None
    moderation_status: str
    resolution_status: str
    is_anonymous: bool
    created_at: datetime


@dataclass(frozen=True)
class IncidentFilters:
    """Optional filters shared by the heat map and building summary. `from_`
    and `to` are inclusive campus-local dates."""

    category_id: int | None = None
    severity: Severity | None = None
    from_: date | None = None
    to: date | None = None


class HeatmapPoint(BaseModel):
    id: int
    latitude: float
    longitude: float
    severity: Severity
    weight: float
    resolution_status: str
    # Added for the map dashboard's activity list (additive, §3.4 rule 5).
    category: str
    building_name: str | None
    location_text: str | None
    occurred_at: datetime


class IncidentListItem(BaseModel):
    """One approved report in GET /incidents (the community incidents table)."""

    id: int
    reference: str
    category: str
    severity: Severity
    description: str
    occurred_at: datetime
    building_name: str | None
    location_text: str | None
    resolution_status: str
    # The original report plus everyone who said "I see this too".
    reports: int


class HeatmapOut(BaseModel):
    count: int
    points: list[HeatmapPoint]


class IncidentDetailOut(BaseModel):
    """GET /incidents/{id}. Never includes the reporter's identity."""

    id: int
    reference: str
    category: str
    is_dangerous: bool
    severity: Severity
    reported_severity: Severity
    description: str
    occurred_at: datetime
    location_text: str | None
    building_name: str | None
    latitude: float
    longitude: float
    moderation_status: str
    resolution_status: str
    created_at: datetime
    score: int
    upvotes: int
    downvotes: int
    my_vote: Literal[-1, 0, 1]


class VoteIn(BaseModel):
    value: Literal[-1, 0, 1]


class VoteOut(BaseModel):
    score: int
    my_vote: Literal[-1, 0, 1]
    severity: Severity


class AdminIncidentOut(BaseModel):
    """GET /admin/incidents. `reporter_name` is "Anonymous" for anonymous reports."""

    id: int
    reference: str
    category: str
    severity: Severity
    reported_severity: Severity
    description: str
    occurred_at: datetime
    location_text: str | None
    building_name: str | None
    latitude: float
    longitude: float
    reporter_name: str
    is_anonymous: bool
    report_type: str
    moderation_status: str
    resolution_status: str
    created_at: datetime


class IncidentModerationOut(BaseModel):
    id: int
    reference: str
    moderation_status: str


ResolutionStatus = Literal["submitted", "in_progress", "resolved"]


class ResolutionIn(BaseModel):
    """PATCH /admin/incidents/{id}/status."""

    resolution_status: ResolutionStatus


class ResolutionOut(BaseModel):
    id: int
    reference: str
    resolution_status: ResolutionStatus


class BuildingRef(BaseModel):
    id: int
    name: str


class BuildingSummaryOut(BaseModel):
    """GET /incidents/summary. Counts only - never reporter ids or names."""

    building: BuildingRef
    total_reports: int
    unique_reporters: int

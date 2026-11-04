"""Pin-placement schemas - docs/team-plan.md §5.5. Owner: Muhammad Abeed Hassan."""

from datetime import datetime

from pydantic import BaseModel


class ClubRefOut(BaseModel):
    id: int
    name: str


class PlaceableEventOut(BaseModel):
    id: int
    title: str
    status: str
    start_time: datetime
    end_time: datetime
    location_text: str
    building_id: int | None
    latitude: float | None
    longitude: float | None
    club: ClubRefOut


class EventLocationPatch(BaseModel):
    latitude: float
    longitude: float
    building_id: int | None = None

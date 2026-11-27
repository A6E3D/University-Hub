"""Map pin schemas - must match MapEventPin in §5.5. Owner: Borhan Uddin (see docs/team-plan.md §3.3).

The frontend type lives in frontend/src/features/map/types.ts; keep the two in
sync and only ever ADD fields.
"""

from datetime import datetime

from pydantic import BaseModel

from backend.api_types.events import ClubRef


class MapEventPin(BaseModel):
    """One published event on the campus map (US-4.1A, 4.2A)."""

    id: int
    title: str
    description: str
    start_time: datetime
    end_time: datetime
    location_text: str
    building_name: str | None
    # Always set: events without their own or their building's coordinates
    # are left off the map entirely.
    latitude: float
    longitude: float
    is_free: bool
    is_happening_now: bool
    # None for a student-posted event (no hosting club).
    club: ClubRef | None
    can_manage: bool

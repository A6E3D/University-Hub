"""Events (US-1.1A, 1.2A, event management) - §5.2. Owner: Borhan Uddin (see docs/team-plan.md §3.3).

Thin layer: parse the request, call services/events.py, return its result.
Static paths (/managed, /hostable-clubs, /student) are declared before /{event_id}
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.events import ClubRef, EventCard, EventDetail, EventWrite, StudentEventWrite
from backend.db_helper import get_db
from backend.deps import get_current_profile
from backend.models import User
from backend.services import events as service

router = APIRouter(prefix="/events", tags=["events"], dependencies=[Depends(get_current_profile)])

Db = Annotated[AsyncSession, Depends(get_db)]
Profile = Annotated[User, Depends(get_current_profile)]


@router.get("", response_model=list[EventCard])
async def list_events(
    db: Db,
    cost: Annotated[service.CostFilter | None, Query(description="free (cost = 0) or paid (cost > 0); omit for all")] = None,
    q: Annotated[str | None, Query(max_length=100, description="Case-insensitive search in the title")] = None,
) -> list[EventCard]:
    """Published events that haven't ended yet, soonest first (US-1.1A, US-1.2A)."""
    return await service.list_upcoming(db, cost, q)


@router.get("/mine", response_model=list[EventDetail])
async def list_my_events(db: Db, profile: Profile) -> list[EventDetail]:
    """Events the caller signed up for, including ended and cancelled events."""
    return await service.list_my_events(db, profile)


@router.get("/managed", response_model=list[EventDetail])
async def list_managed_events(db: Db, profile: Profile) -> list[EventDetail]:
    """Every event (draft, published or cancelled) for the clubs the caller manages."""
    return await service.list_managed(db, profile)


@router.get("/hostable-clubs", response_model=list[ClubRef])
async def list_hostable_clubs(db: Db, profile: Profile) -> list[ClubRef]:
    """The clubs the caller can create events for. Empty until a general
    admin approves their club."""
    return await service.hostable_clubs(db, profile)


@router.get("/{event_id}/signup", response_model=bool)
async def get_event_signup(event_id: int, db: Db, profile: Profile) -> bool:
    return await service.is_signed_up(db, profile, event_id)


@router.post("/{event_id}/signup", response_model=EventCard)
async def sign_up_for_event(event_id: int, db: Db, profile: Profile) -> EventCard:
    """Register the caller for a published event that hasn't ended."""
    return await service.sign_up(db, profile, event_id)


@router.post("", response_model=EventDetail, status_code=status.HTTP_201_CREATED)
async def create_event(body: EventWrite, db: Db, profile: Profile) -> EventDetail:
    """Create an event as a draft. Publish it with POST /events/{id}/publish."""
    return await service.create_event(db, profile, body)


@router.post("/student", response_model=EventDetail, status_code=status.HTTP_201_CREATED)
async def create_student_event(body: StudentEventWrite, db: Db, profile: Profile) -> EventDetail:
    """Any signed-in student posts an event with no club. Published at once."""
    return await service.create_student_event(db, profile, body)


@router.get("/{event_id}", response_model=EventDetail)
async def get_event(event_id: int, db: Db, profile: Profile) -> EventDetail:
    """One event. Drafts and cancelled events are 404 unless you manage the club."""
    return await service.get_detail(db, profile, event_id)


@router.put("/{event_id}", response_model=EventDetail)
async def update_event(event_id: int, body: EventWrite, db: Db, profile: Profile) -> EventDetail:
    return await service.update_event(db, profile, event_id, body)


@router.post("/{event_id}/publish", response_model=EventDetail)
async def publish_event(event_id: int, db: Db, profile: Profile) -> EventDetail:
    return await service.publish_event(db, profile, event_id)


@router.post("/{event_id}/cancel", response_model=EventDetail)
async def cancel_event(event_id: int, db: Db, profile: Profile) -> EventDetail:
    """Cancelled events disappear from GET /events and the map."""
    return await service.cancel_event(db, profile, event_id)

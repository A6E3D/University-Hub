"""Club executives placing/moving event pins (US-4.2) - §5.5. Owner: Muhammad Abeed Hassan (see docs/team-plan.md §3.3)."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.map_pins import ClubRefOut, EventLocationPatch, PlaceableEventOut
from backend.campus import on_campus
from backend.db_helper import get_db
from backend.deps import ensure_can_manage_club, get_current_profile, get_managed_club_ids
from backend.models import Building, Club, Event, User

def _field_error(field: str, message: str) -> HTTPException:
    return HTTPException(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        detail=[{"loc": ["body", field], "msg": message, "type": "value_error"}],
    )


router = APIRouter(prefix="/map", tags=["map pins"], dependencies=[Depends(get_current_profile)])

@router.get("/events/placeable", response_model=list[PlaceableEventOut])
async def placeable_events(
    profile: User = Depends(get_current_profile), db: AsyncSession = Depends(get_db)
) -> list[PlaceableEventOut]:
    club_ids = await get_managed_club_ids(db, profile)
    if profile.role != "admin" and not club_ids:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Club executives only")
    if not club_ids:
        return []
    rows = (
        await db.execute(
            select(Event, Club)
            .join(Club, Club.id == Event.club_id)
            .where(
                Event.club_id.in_(club_ids),
                Event.status.in_(("draft", "published")),
                Event.end_time > datetime.now(timezone.utc),
            )
            .order_by(Event.start_time, Event.id)
        )
    ).all()
    return [
        PlaceableEventOut(
            id=e.id,
            title=e.title,
            status=e.status,
            start_time=e.start_time,
            end_time=e.end_time,
            location_text=e.location_text,
            building_id=e.building_id,
            latitude=e.latitude,
            longitude=e.longitude,
            club=ClubRefOut(id=c.id, name=c.name),
        )
        for e, c in rows
    ]


@router.patch("/events/{event_id}/location", response_model=PlaceableEventOut)
async def set_event_location(
    event_id: int,
    body: EventLocationPatch,
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> PlaceableEventOut:
    event = await db.get(Event, event_id)
    if event is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Event not found")
    await ensure_can_manage_club(db, profile, event.club_id)
    # Mirror the placeable list above: a cancelled or ended event isn't shown on
    # the map, so moving its pin is a wrong-state action (409, checklist A5/D3),
    # not a silent no-op. Checked after the permission check so a non-manager
    # still gets 403 and learns nothing about the event's state.
    ends = event.end_time
    if ends.tzinfo is None:  # SQLite (tests) drops the zone; Postgres keeps it. Stored as UTC.
        ends = ends.replace(tzinfo=timezone.utc)
    if event.status == "cancelled" or ends <= datetime.now(timezone.utc):
        raise HTTPException(status.HTTP_409_CONFLICT, "This event is cancelled or has ended")

    # Field-shaped like FastAPI's own 422s (inspection L5), so a form can
    # attach the message to the right field.
    if not on_campus(body.latitude, body.longitude):
        raise _field_error("latitude", "That location is outside campus")
    if body.building_id is not None and await db.get(Building, body.building_id) is None:
        raise _field_error("building_id", "Unknown building")

    event.latitude = body.latitude
    event.longitude = body.longitude
    # Only touch building_id when the client sent the field (null clears it).
    if "building_id" in body.model_fields_set:
        event.building_id = body.building_id
    await db.commit()
    await db.refresh(event)

    club = await db.get(Club, event.club_id)
    return PlaceableEventOut(
        id=event.id,
        title=event.title,
        status=event.status,
        start_time=event.start_time,
        end_time=event.end_time,
        location_text=event.location_text,
        building_id=event.building_id,
        latitude=event.latitude,
        longitude=event.longitude,
        club=ClubRefOut(id=club.id, name=club.name),
    )

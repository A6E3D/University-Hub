"""Campus map event pins (US-4.1A, 4.2A) - §5.5. Owner: Borhan Uddin (see docs/team-plan.md §3.3).

Abeed's pin placement endpoints (/map/events/placeable, PATCH
/map/events/{id}/location) live in routers/map_pins.py, not here.
"""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.events import ClubRef
from backend.api_types.map import MapEventPin
from backend.db_helper import get_db
from backend.deps import get_current_profile, get_managed_club_ids
from backend.models import Building, Event, User
from backend.services.events import card_select, is_free, is_happening_now, utc_now

router = APIRouter(prefix="/map", tags=["map"], dependencies=[Depends(get_current_profile)])

Db = Annotated[AsyncSession, Depends(get_db)]
Profile = Annotated[User, Depends(get_current_profile)]


@router.get("/events", response_model=list[MapEventPin])
async def list_map_events(
    db: Db,
    profile: Profile,
    from_: Annotated[
        datetime | None,
        Query(alias="from", description="Only events still running at or after this time (ISO 8601)"),
    ] = None,
    to: Annotated[
        datetime | None,
        Query(description="Only events starting before this time (ISO 8601)"),
    ] = None,
) -> list[MapEventPin]:
    """Published events that haven't ended, with a location on the map,
    soonest first. `from`/`to` narrow it to events overlapping that window."""
    # A bare "2026-11-09T00:00" has no timezone; read it as UTC so the
    # comparison with timestamptz columns is well defined.
    from_ = from_.replace(tzinfo=UTC) if from_ is not None and from_.tzinfo is None else from_
    to = to.replace(tzinfo=UTC) if to is not None and to.tzinfo is None else to
    if from_ is not None and to is not None and to <= from_:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="'to' must be after 'from'")

    now = utc_now()
    # Ended events never show, even if `from` is in the past: the map is
    # "what's on", and the date pills only ever narrow it (Today / This week).
    query = (
        card_select()
        .add_columns(Building.latitude.label("building_lat"), Building.longitude.label("building_lng"))
        .where(Event.status == "published", Event.end_time > now)
    )
    # Overlap, not containment: an event that started before `from` but is
    # still running belongs in "Today".
    if from_ is not None:
        query = query.where(Event.end_time > from_)
    if to is not None:
        query = query.where(Event.start_time < to)

    rows = (await db.execute(query.order_by(Event.start_time, Event.id))).all()
    managed = await get_managed_club_ids(db, profile)

    pins: list[MapEventPin] = []
    for row in rows:
        event: Event = row.Event
        # Use the event's own pin only when both halves are set, so we never
        # mix an event latitude with a building longitude.
        if event.latitude is not None and event.longitude is not None:
            lat, lng = event.latitude, event.longitude
        elif row.building_lat is not None and row.building_lng is not None:
            lat, lng = row.building_lat, row.building_lng
        else:
            continue  # nowhere to put it

        pins.append(
            MapEventPin(
                id=event.id,
                title=event.title,
                description=event.description,
                start_time=event.start_time,
                end_time=event.end_time,
                location_text=event.location_text,
                building_name=row.building_name,
                latitude=lat,
                longitude=lng,
                is_free=is_free(event.cost),
                is_happening_now=is_happening_now(event.start_time, event.end_time, now),
                club=ClubRef(id=event.club_id, name=row.club_name) if event.club_id is not None else None,
                can_manage=event.club_id in managed,
            )
        )
    return pins

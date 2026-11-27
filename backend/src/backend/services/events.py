"""Event business logic. Owner: Borhan Uddin (see docs/team-plan.md §3.3).

The routers stay thin: they parse the request, call into here, and return
what this module builds. The map (routers/map.py, B5) reuses `is_free`,
`is_happening_now` and `card_select` so the rules live in one place.
"""

from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any, Literal

from fastapi import HTTPException, status
from sqlalchemy import Select, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.events import ClubRef, EventCard, EventDetail, EventWrite, StudentEventWrite
from backend.deps import ensure_can_manage_club, get_managed_club_ids
from backend.models import Building, Club, Event, EventSignup, User

CostFilter = Literal["free", "paid"]

# A start time this far in the past is still accepted, so a form filled in
# "for right now" isn't rejected because a minute passed before saving.
START_TIME_GRACE = timedelta(minutes=5)


def utc_now() -> datetime:
    return datetime.now(UTC)


#These are rules(functions checking values, no database access on these)


def is_free(cost: Decimal | float | int | None) -> bool:
    """Free means a cost of exactly 0 (US-1.2A)."""
    return cost is None or Decimal(str(cost)) == 0


def is_happening_now(start_time: datetime, end_time: datetime, now: datetime) -> bool:
    """Shown as "Happening now" (AT-1.1A)."""
    return start_time <= now < end_time


#Response builders, takes data from the database and builds the Objs
#card_select() makes the query, then the_to_helpers converts the rows into EventCard or EventDetail Objs

def card_select() -> Select:
    """Events joined with what a card needs - club (if any), building name and
    attendee count - in a single query (the count is a correlated subquery, so there's
    no N+1)."""
    attendee_count = (
        select(func.count())
        .select_from(EventSignup)
        .where(EventSignup.event_id == Event.id)
        .correlate(Event)
        .scalar_subquery()
    )
    return (
        select(
            Event,
            Club.name.label("club_name"),
            Building.name.label("building_name"),
            attendee_count.label("attendee_count"),
        )
        # Outer join: a student-posted event has no club.
        .outerjoin(Club, Club.id == Event.club_id)
        .outerjoin(Building, Building.id == Event.building_id)
    )


def _card_fields(row: Any, now: datetime) -> dict[str, Any]:
    event: Event = row.Event
    return {
        "id": event.id,
        "title": event.title,
        "poster_url": event.poster_url,
        "start_time": event.start_time,
        "end_time": event.end_time,
        "location_text": event.location_text,
        "building_name": row.building_name,
        "cost": float(event.cost),
        "is_free": is_free(event.cost),
        "is_happening_now": is_happening_now(event.start_time, event.end_time, now),
        "attendee_count": row.attendee_count,
        "club": ClubRef(id=event.club_id, name=row.club_name) if event.club_id is not None else None,
    }


def _to_card(row: Any, now: datetime) -> EventCard:
    return EventCard(**_card_fields(row, now))


def _to_detail(row: Any, now: datetime, managed_club_ids: set[int], is_admin: bool = False) -> EventDetail:
    event: Event = row.Event
    return EventDetail(
        **_card_fields(row, now),
        description=event.description,
        free_food=event.free_food,
        what_to_bring=event.what_to_bring,
        building_id=event.building_id,
        latitude=event.latitude,
        longitude=event.longitude,
        status=event.status,
        # A student-posted event has no club; only a general admin can
        # moderate it (cancel / re-publish).
        can_manage=event.club_id in managed_club_ids or (event.club_id is None and is_admin),
    )


def _escape_like(text: str) -> str:
    return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")




#Funtion with only Read auth
#Reads from the database
#Runs querys



async def list_upcoming(
    db: AsyncSession, cost: CostFilter | None, q: str | None
) -> list[EventCard]:
    """GET /events - published, not yet ended, soonest first (US-1.1A, 1.2A)."""
    now = utc_now()
    query = card_select().where(Event.status == "published", Event.end_time > now)

    if cost == "free":
        query = query.where(Event.cost == 0)
    elif cost == "paid":
        query = query.where(Event.cost > 0)

    if q and q.strip():
        query = query.where(Event.title.ilike(f"%{_escape_like(q.strip())}%", escape="\\"))

    rows = (await db.execute(query.order_by(Event.start_time, Event.id))).all()
    return [_to_card(row, now) for row in rows]


async def list_my_events(db: AsyncSession, user: User) -> list[EventDetail]:
    """Events the caller signed up for, including ended and cancelled events."""
    now = utc_now()
    managed = await get_managed_club_ids(db, user)
    rows = (
        await db.execute(
            card_select()
            .join(EventSignup, EventSignup.event_id == Event.id)
            .where(EventSignup.user_id == user.id)
            .order_by(Event.start_time.desc(), Event.id)
        )
    ).all()
    return [_to_detail(row, now, managed, is_admin=user.role == "admin") for row in rows]


async def is_signed_up(db: AsyncSession, user: User, event_id: int) -> bool:
    return await db.get(EventSignup, (event_id, user.id)) is not None


async def sign_up(db: AsyncSession, user: User, event_id: int) -> EventCard:
    event = await db.get(Event, event_id)
    if event is None or event.status == "draft":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    if event.status == "cancelled":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This event has been cancelled",
        )
    if event.end_time <= utc_now():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This event has already ended",
        )

    signup_key = (event_id, user.id)
    if await db.get(EventSignup, signup_key) is None:
        db.add(EventSignup(event_id=event_id, user_id=user.id))
        try:
            await db.commit()
        except IntegrityError:
            await db.rollback()
            if await db.get(EventSignup, signup_key) is None:
                raise

    row = (await db.execute(card_select().where(Event.id == event_id))).one()
    return _to_card(row, utc_now())


async def get_detail(db: AsyncSession, user: User, event_id: int) -> EventDetail:
    """GET /events/{id}. Drafts and unjoined cancelled events are manager-only."""
    row = (await db.execute(card_select().where(Event.id == event_id))).first()
    managed = await get_managed_club_ids(db, user)

    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    if row.Event.club_id not in managed and (
        row.Event.status == "draft"
        or (row.Event.status == "cancelled" and not await is_signed_up(db, user, event_id))
    ):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    return _to_detail(row, utc_now(), managed, is_admin=user.role == "admin")


async def hostable_clubs(db: AsyncSession, user: User) -> list[ClubRef]:
    """GET /events/hostable-clubs - the clubs the caller may create events for."""
    await _require_event_manager(db, user)
    ids = await get_managed_club_ids(db, user)
    if not ids:
        return []
    clubs = (await db.execute(select(Club.id, Club.name).where(Club.id.in_(ids)).order_by(Club.name))).all()
    return [ClubRef(id=club.id, name=club.name) for club in clubs]


async def list_managed(db: AsyncSession, user: User) -> list[EventDetail]:
    """GET /events/managed - every event (any status) for the caller's clubs."""
    await _require_event_manager(db, user)
    ids = await get_managed_club_ids(db, user)
    if not ids:
        return []
    rows = (
        await db.execute(card_select().where(Event.club_id.in_(ids)).order_by(Event.start_time.desc(), Event.id))
    ).all()
    now = utc_now()
    return [_to_detail(row, now, ids) for row in rows]


async def detail_for_manager(db: AsyncSession, user: User, event_id: int) -> EventDetail:
    row = (await db.execute(card_select().where(Event.id == event_id))).one()
    return _to_detail(row, utc_now(), await get_managed_club_ids(db, user), is_admin=user.role == "admin")


#Functionm with write auth



async def _require_event_manager(db: AsyncSession, user: User) -> None:
    """Admins, and executives of at least one approved club."""
    if user.role != "admin" and not await get_managed_club_ids(db, user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only club executives can manage events",
        )


def _field_error(field: str, message: str) -> HTTPException:
    """A 422 in FastAPI's own validation shape, so the form can highlight
    `field` exactly like a schema error."""
    return HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        detail=[{"type": "value_error", "loc": ["body", field], "msg": message, "input": None}],
    )


async def _get_building(db: AsyncSession, building_id: int | None) -> Building | None:
    if building_id is None:
        return None
    building = await db.get(Building, building_id)
    if building is None:
        raise _field_error("building_id", "Building not found")
    return building


async def get_managed_event(db: AsyncSession, user: User, event_id: int) -> Event:
    """The event, if the caller may manage it. 404 if it doesn't exist, 403 if
    it does but belongs to a club the caller doesn't manage.

    A student-posted event has no club, so no executive manages it; general
    admins can still moderate it (cancel or re-publish), otherwise an
    inappropriate post could only be removed in the database."""
    event = await db.get(Event, event_id)
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    if event.club_id is None:
        if user.role != "admin":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You don't manage this event")
        return event
    await ensure_can_manage_club(db, user, event.club_id)
    return event


async def create_event(db: AsyncSession, user: User, body: EventWrite) -> EventDetail:
    """POST /events - always creates a draft."""
    await _require_event_manager(db, user)
    await ensure_can_manage_club(db, user, body.club_id)

    now = utc_now()
    if body.start_time < now - START_TIME_GRACE:
        raise _field_error("start_time", "Start time can't be in the past")
    building = await _get_building(db, body.building_id)

    event = Event(
        club_id=body.club_id,
        organizer_id=user.id,
        title=body.title,
        description=body.description,
        poster_url=body.poster_url,
        start_time=body.start_time,
        end_time=body.end_time,
        cost=body.cost,
        free_food=body.free_food,
        free_food_updated_at=now if body.free_food else None,
        what_to_bring=body.what_to_bring,
        location_text=body.location_text,
        building_id=body.building_id,
        # Start on the building's spot; club admins can fine-tune the pin on
        # the Campus Map later (Abeed's PATCH /map/events/{id}/location).
        latitude=building.latitude if building else None,
        longitude=building.longitude if building else None,
        status="draft",
    )
    db.add(event)
    await db.commit()
    return await detail_for_manager(db, user, event.id)


# Text shown for a student event pinned on the map with no building or details.
PINNED_LOCATION_TEXT = "Pinned on the map"


async def create_student_event(db: AsyncSession, user: User, body: StudentEventWrite) -> EventDetail:
    """POST /events/student - any student says "something's happening here".

    No club and no draft step: it goes straight onto the Events list and the
    map at the exact spot picked (not the building's). Nobody can edit it
    afterwards; it drops off once it ends."""
    now = utc_now()
    if body.start_time < now - START_TIME_GRACE:
        raise _field_error("start_time", "Start time can't be in the past")
    building = await _get_building(db, body.building_id)

    event = Event(
        club_id=None,
        organizer_id=user.id,
        title=body.title,
        description=body.description,
        start_time=body.start_time,
        end_time=body.end_time,
        location_text=body.location_text or (building.name if building else PINNED_LOCATION_TEXT),
        building_id=body.building_id,
        latitude=body.latitude,
        longitude=body.longitude,
        status="published",
    )
    db.add(event)
    await db.commit()
    return await detail_for_manager(db, user, event.id)


async def update_event(db: AsyncSession, user: User, event_id: int, body: EventWrite) -> EventDetail:
    """PUT /events/{id}. Moving the event to another club needs the caller to
    manage that club too."""
    event = await get_managed_event(db, user, event_id)
    if event.club_id is None:
        # Student posts are never edited, only cancelled (see create_student_event).
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Student-posted events can't be edited, only cancelled",
        )
    if event.end_time <= utc_now():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This event has already ended and can no longer be edited",
        )
    if body.club_id != event.club_id:
        await ensure_can_manage_club(db, user, body.club_id)

    now = utc_now()
    # Only a *changed* start time has to be in the future, so an organizer can
    # still fix the description of an event that's already under way.
    if body.start_time != event.start_time and body.start_time < now - START_TIME_GRACE:
        raise _field_error("start_time", "Start time can't be in the past")

    if body.building_id != event.building_id:
        building = await _get_building(db, body.building_id)
        if building is not None:
            # A new building moves the pin there; a pin placed by hand for the
            # old building would be in the wrong place now.
            event.latitude, event.longitude = building.latitude, building.longitude
        event.building_id = body.building_id

    if body.free_food != event.free_food:
        event.free_food_updated_at = now

    event.club_id = body.club_id
    event.title = body.title
    event.description = body.description
    event.poster_url = body.poster_url
    event.start_time = body.start_time
    event.end_time = body.end_time
    event.cost = body.cost
    event.free_food = body.free_food
    event.what_to_bring = body.what_to_bring
    event.location_text = body.location_text

    await db.commit()
    return await detail_for_manager(db, user, event.id)


async def publish_event(db: AsyncSession, user: User, event_id: int) -> EventDetail:
    """POST /events/{id}/publish - a draft or cancelled event goes live."""
    event = await get_managed_event(db, user, event_id)
    if event.status != "published":
        if event.end_time <= utc_now():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This event has already ended, so it can't be published",
            )
        event.status = "published"
        await db.commit()
    return await detail_for_manager(db, user, event.id)


async def cancel_event(db: AsyncSession, user: User, event_id: int) -> EventDetail:
    """POST /events/{id}/cancel - hides it from lists and the map."""
    event = await get_managed_event(db, user, event_id)
    if event.status != "cancelled":
        event.status = "cancelled"
        await db.commit()
    return await detail_for_manager(db, user, event.id)

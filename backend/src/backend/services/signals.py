"""Instant signals business logic. Owner: Mir Shabab Hasnat.

A signal is created straight away (no form, no moderation), so the limits
live here on the backend where the client can't skip them:
  - one signal of each kind per user every COOLDOWN, and
  - the heat map only counts signals from the last SIGNAL_TTL.
"""

from datetime import UTC, datetime, timedelta
from math import ceil, hypot

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.signals import CooldownsOut, SignalCreate, SignalOut
from backend.models import Building, InstantSignal, User

SIGNAL_TTL = timedelta(hours=12)
COOLDOWN = timedelta(minutes=10)

# Same box as the frontend's CAMPUS_BOUNDS and the pin / incident checks.
_CENTER_LAT, _CENTER_LNG, _PAD = 52.1324, -106.634, 0.02


def _now() -> datetime:
    return datetime.now(UTC)


def _to_out(signal: InstantSignal) -> SignalOut:
    return SignalOut(
        id=signal.id,
        kind=signal.kind,
        latitude=signal.latitude,
        longitude=signal.longitude,
        building_id=signal.building_id,
        created_at=signal.created_at,
    )


async def _last_sent(db: AsyncSession, user: User, kind: str) -> datetime | None:
    return await db.scalar(
        select(InstantSignal.created_at)
        .where(InstantSignal.user_id == user.id, InstantSignal.kind == kind)
        .order_by(InstantSignal.created_at.desc())
        .limit(1)
    )


def _seconds_left(last: datetime | None, now: datetime) -> int:
    if last is None:
        return 0
    if last.tzinfo is None:  # SQLite in tests drops the zone
        last = last.replace(tzinfo=UTC)
    return max(0, ceil((last + COOLDOWN - now).total_seconds()))


async def cooldowns(db: AsyncSession, user: User) -> CooldownsOut:
    now = _now()
    return CooldownsOut(
        incident=_seconds_left(await _last_sent(db, user, "incident"), now),
        activity=_seconds_left(await _last_sent(db, user, "activity"), now),
    )


async def _nearest_building_id(db: AsyncSession, lat: float, lng: float) -> int | None:
    buildings = (await db.execute(select(Building.id, Building.latitude, Building.longitude))).all()
    # Longitude degrees are ~0.6 the length of latitude degrees up here.
    best = min(buildings, key=lambda b: hypot(b.latitude - lat, (b.longitude - lng) * 0.6), default=None)
    return best.id if best else None


async def create(db: AsyncSession, user: User, body: SignalCreate) -> SignalOut:
    if abs(body.latitude - _CENTER_LAT) > _PAD or abs(body.longitude - _CENTER_LNG) > _PAD:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "You need to be on campus to send this")

    wait = _seconds_left(await _last_sent(db, user, body.kind), _now())
    if wait:
        # In the body as well as the header: browsers hide Retry-After from
        # cross-origin JS unless CORS exposes it.
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            detail={"message": f"You can send another in {ceil(wait / 60)} min", "retry_after": wait},
            headers={"Retry-After": str(wait)},
        )

    signal = InstantSignal(
        kind=body.kind,
        user_id=user.id,
        latitude=body.latitude,
        longitude=body.longitude,
        building_id=await _nearest_building_id(db, body.latitude, body.longitude),
        created_at=_now(),
    )
    db.add(signal)
    await db.commit()
    await db.refresh(signal)
    return _to_out(signal)


async def recent(db: AsyncSession, kind: str | None) -> list[SignalOut]:
    query = select(InstantSignal).where(InstantSignal.created_at > _now() - SIGNAL_TTL)
    if kind is not None:
        query = query.where(InstantSignal.kind == kind)
    return [_to_out(s) for s in (await db.scalars(query.order_by(InstantSignal.created_at.desc()))).all()]

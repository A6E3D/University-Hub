"""Instant "Incident now" / "Activity now" signals (heat map only, never
pins). Owner: Mir Shabab Hasnat (see docs/team-plan.md §3.3)."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.signals import CooldownsOut, SignalCreate, SignalKind, SignalOut
from backend.db_helper import get_db
from backend.deps import get_current_profile
from backend.models import User
from backend.services import signals as service

router = APIRouter(prefix="/signals", tags=["signals"], dependencies=[Depends(get_current_profile)])


@router.post("", response_model=SignalOut, status_code=status.HTTP_201_CREATED)
async def send_signal(
    body: SignalCreate,
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> SignalOut:
    """Created instantly at the given spot. 429 (with `retry_after` seconds)
    while the caller's cooldown for that kind is running."""
    return await service.create(db, profile, body)


@router.get("", response_model=list[SignalOut])
async def recent_signals(kind: SignalKind | None = None, db: AsyncSession = Depends(get_db)) -> list[SignalOut]:
    """Signals from the last 12 hours, newest first."""
    return await service.recent(db, kind)


@router.get("/cooldowns", response_model=CooldownsOut)
async def my_cooldowns(
    profile: User = Depends(get_current_profile), db: AsyncSession = Depends(get_db)
) -> CooldownsOut:
    return await service.cooldowns(db, profile)

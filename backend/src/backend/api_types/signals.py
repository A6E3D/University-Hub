"""Instant "Incident now" / "Activity now" signals. Owner: Mir Shabab Hasnat."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel

SignalKind = Literal["incident", "activity"]


class SignalCreate(BaseModel):
    kind: SignalKind
    latitude: float
    longitude: float


class SignalOut(BaseModel):
    id: int
    kind: SignalKind
    latitude: float
    longitude: float
    # Nearest building, for the per-area counts on the dashboard map.
    building_id: int | None = None
    created_at: datetime


class CooldownsOut(BaseModel):
    """Seconds until the caller may send each kind again (0 = now)."""

    incident: int
    activity: int

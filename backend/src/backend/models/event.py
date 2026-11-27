"""Owner: Borhan Uddin (see docs/team-plan.md §3.3)."""

import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    Numeric,
    String,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from backend.models.base import Base, TimestampMixin, check_in

EVENT_STATUSES = ("draft", "published", "cancelled")


class Event(Base, TimestampMixin):
    """An event, hosted by a club or posted by any student (`club_id` NULL).
    Only `published` events are visible to students."""

    __tablename__ = "events"
    __table_args__ = (
        CheckConstraint(check_in("status", EVENT_STATUSES), name="events_status_check"),
        CheckConstraint("end_time > start_time", name="events_time_order_check"),
        CheckConstraint("cost >= 0", name="events_cost_check"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    # NULL for a student-posted "something's happening here" event.
    club_id: Mapped[int | None] = mapped_column(ForeignKey("clubs.id", ondelete="CASCADE"))
    organizer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String, nullable=False)
    description: Mapped[str] = mapped_column(String, nullable=False)
    poster_url: Mapped[str | None] = mapped_column(String)
    start_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    end_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    # 0 means free.
    cost: Mapped[Decimal] = mapped_column(Numeric(8, 2), nullable=False, server_default="0")
    free_food: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    free_food_updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    what_to_bring: Mapped[str | None] = mapped_column(String)
    location_text: Mapped[str] = mapped_column(String, nullable=False)
    building_id: Mapped[int | None] = mapped_column(ForeignKey("buildings.id", ondelete="SET NULL"))
    latitude: Mapped[float | None] = mapped_column(Float)
    longitude: Mapped[float | None] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String, nullable=False, server_default="draft")



class EventSignup(Base):
    """A user registered for an event. Only written by the sign-up stretch (B8)."""

    __tablename__ = "event_signups"

    event_id: Mapped[int] = mapped_column(
        ForeignKey("events.id", ondelete="CASCADE"), primary_key=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    signed_up_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

"""Owner: Muhammad Abeed Hassan (see docs/team-plan.md §3.3)."""

import uuid
from datetime import date, datetime

from sqlalchemy import CheckConstraint, Date, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from backend.models.base import Base, TimestampMixin, check_in

CLUB_STATUSES = ("pending", "approved", "rejected")
CLUB_MEMBER_ROLES = ("executive", "member")


class Club(Base, TimestampMixin):
    """A student club. Starts as a `pending` request until a general admin
    approves (ratifies) or rejects it."""

    __tablename__ = "clubs"
    __table_args__ = (CheckConstraint(check_in("status", CLUB_STATUSES), name="clubs_status_check"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    description: Mapped[str] = mapped_column(String, nullable=False)
    category: Mapped[str] = mapped_column(String, nullable=False)
    status: Mapped[str] = mapped_column(String, nullable=False, server_default="pending")
    requested_by: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    rejection_reason: Mapped[str | None] = mapped_column(String)
    ratified_on: Mapped[date | None] = mapped_column(Date)


class ClubMember(Base):
    """Joins users to clubs. `executive` rows are the club's leadership."""

    __tablename__ = "club_members"
    __table_args__ = (
        CheckConstraint(check_in("role", CLUB_MEMBER_ROLES), name="club_members_role_check"),
    )

    club_id: Mapped[int] = mapped_column(
        ForeignKey("clubs.id", ondelete="CASCADE"), primary_key=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    role: Mapped[str] = mapped_column(String, nullable=False, server_default="member")
    title: Mapped[str | None] = mapped_column(String)
    joined_on: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

"""Owner: Mir Shabab Hasnat (see docs/team-plan.md §3.3)."""

import uuid
from datetime import datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    SmallInteger,
    String,
)
from sqlalchemy import func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from backend.models.base import Base, TimestampMixin, check_in

SEVERITIES = ("low", "medium", "high")
REPORT_TYPES = ("quick", "form")
MODERATION_STATUSES = ("pending", "approved", "rejected")
RESOLUTION_STATUSES = ("submitted", "in_progress", "resolved")
SIGNAL_KINDS = ("incident", "activity")


class IncidentCategory(Base):
    __tablename__ = "incident_categories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    is_dangerous: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")


class IncidentReport(Base, TimestampMixin):
    """A campus incident. Only `approved` reports appear on the heat map.

    `reported_severity` is what the reporter chose; `severity` is the current
    value, recalculated from net votes (docs/team-plan.md §4).
    """

    __tablename__ = "incident_reports"
    __table_args__ = (
        CheckConstraint(check_in("reported_severity", SEVERITIES), name="incident_reports_reported_severity_check"),
        CheckConstraint(check_in("severity", SEVERITIES), name="incident_reports_severity_check"),
        CheckConstraint(check_in("report_type", REPORT_TYPES), name="incident_reports_report_type_check"),
        CheckConstraint(check_in("moderation_status", MODERATION_STATUSES), name="incident_reports_moderation_status_check"),
        CheckConstraint(check_in("resolution_status", RESOLUTION_STATUSES), name="incident_reports_resolution_status_check"),
        # Heat map / summary filter: approved reports in a date range. The
        # table already existed when this was added, so existing databases
        # get it from backend/sql/2026-10-24-shabab-incident-heatmap-index.sql.
        Index("ix_incident_reports_moderation_occurred", "moderation_status", "occurred_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    reporter_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    is_anonymous: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    category_id: Mapped[int] = mapped_column(ForeignKey("incident_categories.id"), nullable=False)
    reported_severity: Mapped[str] = mapped_column(String, nullable=False)
    severity: Mapped[str] = mapped_column(String, nullable=False)
    description: Mapped[str] = mapped_column(String, nullable=False)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    location_text: Mapped[str | None] = mapped_column(String)
    building_id: Mapped[int | None] = mapped_column(ForeignKey("buildings.id", ondelete="SET NULL"))
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    report_type: Mapped[str] = mapped_column(String, nullable=False, server_default="form")
    moderation_status: Mapped[str] = mapped_column(String, nullable=False, server_default="pending")
    resolution_status: Mapped[str] = mapped_column(String, nullable=False, server_default="submitted")


class IncidentVote(Base):
    __tablename__ = "incident_votes"
    __table_args__ = (CheckConstraint("value IN (1, -1)", name="incident_votes_value_check"),)

    report_id: Mapped[int] = mapped_column(
        ForeignKey("incident_reports.id", ondelete="CASCADE"), primary_key=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    value: Mapped[int] = mapped_column(SmallInteger, nullable=False)


class InstantSignal(Base):
    """One tap of "Incident now" / "Activity now": just a kind, a place and a
    time. No description, no moderation, never a pin - signals only feed the
    heat map, and stop counting after services/signals.SIGNAL_TTL."""

    __tablename__ = "instant_signals"
    __table_args__ = (
        CheckConstraint(check_in("kind", SIGNAL_KINDS), name="instant_signals_kind_check"),
        # The heat map reads "last 12 h"; the cooldown reads "mine, latest".
        Index("ix_instant_signals_created_at", "created_at"),
        Index("ix_instant_signals_user_kind_created", "user_id", "kind", "created_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    kind: Mapped[str] = mapped_column(String, nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    building_id: Mapped[int | None] = mapped_column(ForeignKey("buildings.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())

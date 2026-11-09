"""All ORM models. Importing this package registers every table in
`Base.metadata`. Each module has one owner (docs/team-plan.md §3.3) - add new
models to your own module, never to someone else's."""

from sqlalchemy import Table

from backend.models.base import Base, TimestampMixin, auth_users
from backend.models.building import Building
from backend.models.club import Club, ClubMember
from backend.models.event import Event, EventSignup
from backend.models.incident import IncidentCategory, IncidentReport, IncidentVote, InstantSignal
from backend.models.user import User


def app_tables() -> list[Table]:
    """Every table this app owns - i.e. everything except the `auth` schema
    stub, which Supabase manages and `create_all` must never touch."""
    return [table for table in Base.metadata.sorted_tables if table.schema != "auth"]


__all__ = [
    "Base",
    "Building",
    "Club",
    "ClubMember",
    "Event",
    "EventSignup",
    "IncidentCategory",
    "IncidentReport",
    "IncidentVote",
    "InstantSignal",
    "TimestampMixin",
    "User",
    "app_tables",
    "auth_users",
]

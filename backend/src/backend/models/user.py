"""Owner: Mir Shabab Hasnat (see docs/team-plan.md §3.3)."""

import uuid

from sqlalchemy import CheckConstraint, ForeignKey, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from backend.models.base import Base, TimestampMixin, check_in

USER_ROLES = ("user", "admin")


class User(Base, TimestampMixin):
    """A profile in our own schema, keyed to Supabase's `auth.users`.

    Created only after the onboarding wizard runs - a verified Supabase
    session (auth.users row) can exist without a row here yet.

    `role = 'admin'` is a general admin. Anyone who is an executive of an
    approved club manages that club (see `deps.get_managed_club_ids`) - there
    is no separate club-admin flag. They only manage the clubs they're an executive
    of (see `deps.get_managed_club_ids`).
    """

    __tablename__ = "users"
    __table_args__ = (CheckConstraint(check_in("role", USER_ROLES), name="users_role_check"),)

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("auth.users.id", ondelete="CASCADE"), primary_key=True
    )
    email: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String, nullable=False)
    role: Mapped[str] = mapped_column(String, nullable=False, server_default="user")

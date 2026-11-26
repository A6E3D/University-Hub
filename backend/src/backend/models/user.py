"""Owner: Mir Shabab Hasnat (see docs/team-plan.md §3.3)."""

import uuid
from datetime import datetime

from sqlalchemy import JSON, CheckConstraint, DateTime, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from backend.models.base import Base, TimestampMixin, check_in

USER_ROLES = ("user", "admin")
CAMPUS_ROLES = ("student", "staff", "faculty", "other")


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
    __table_args__ = (
        CheckConstraint(check_in("role", USER_ROLES), name="users_role_check"),
        CheckConstraint(
            f"campus_role IS NULL OR {check_in('campus_role', CAMPUS_ROLES)}", name="users_campus_role_check"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("auth.users.id", ondelete="CASCADE"), primary_key=True
    )
    email: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String, nullable=False)
    role: Mapped[str] = mapped_column(String, nullable=False, server_default="user")

    # Setup wizard (backend/sql/2026-11-09-shabab-user-profile.sql). All
    # optional; onboarded_at is set when the wizard is finished, and a NULL
    # sends the user back through it.
    pronouns: Mapped[str | None] = mapped_column(String)
    campus_role: Mapped[str | None] = mapped_column(String)
    program: Mapped[str | None] = mapped_column(String)
    year_of_study: Mapped[str | None] = mapped_column(String)
    interests: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    onboarded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    # Profile page (Abeed, 2026-11-25; Shabab agreed to the change). Both
    # optional; added to existing databases by
    # backend/sql/2026-11-25-abeed-user-profile.sql. Edited through
    # PATCH /users/me/page (routers/profile.py), not the wizard. (No bio: the
    # profile is private, so a bio would only ever be read by its author.)
    avatar_url: Mapped[str | None] = mapped_column(Text)  # profile picture, a file in users/<id>/ of the club-media bucket
    cover_url: Mapped[str | None] = mapped_column(Text)  # cover image, same folder rule

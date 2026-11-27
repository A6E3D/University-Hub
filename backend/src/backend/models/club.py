"""Owner: Muhammad Abeed Hassan (see docs/team-plan.md §3.3)."""

import uuid
from datetime import date, datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from backend.models.base import Base, TimestampMixin, check_in

CLUB_STATUSES = ("pending", "approved", "rejected")
CLUB_MEMBER_ROLES = ("executive", "member")


class Club(Base, TimestampMixin):
    """A student club. Starts as a `pending` request until a general admin
    approves (ratifies) or rejects it."""

    __tablename__ = "clubs"
    __table_args__ = (
        CheckConstraint(check_in("status", CLUB_STATUSES), name="clubs_status_check"),
        # The service checks names case-insensitively, but UNIQUE(name) alone
        # let "Chess Club" and "chess club" both in when requested at the same
        # moment (inspection L4). Existing databases:
        # backend/sql/2026-11-27-shabab-club-name-lower-unique.sql.
        Index("clubs_name_lower_key", func.lower(Column("name", String)), unique=True),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    description: Mapped[str] = mapped_column(String, nullable=False)
    category: Mapped[str] = mapped_column(String, nullable=False)
    status: Mapped[str] = mapped_column(String, nullable=False, server_default="pending")
    # SET NULL, not CASCADE: deleting the founder's account must not delete an
    # approved club (and, through it, its members and events). NULL shows as
    # "Former member". Existing databases: backend/sql/2026-11-27-shabab-club-requester-set-null.sql.
    requested_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    rejection_reason: Mapped[str | None] = mapped_column(String)
    ratified_on: Mapped[date | None] = mapped_column(Date)

    # --- Portfolio page fields (Club page plan, section 2) ---
    # All nullable so existing clubs keep working and the page falls back to
    # an initials logo and the category colour. Added to existing databases by
    # backend/sql/2026-11-24-abeed-club-page.sql (create_all never alters).
    # URLs are https-only; that rule is enforced in api_types/club_portfolio.py.
    logo_url: Mapped[str | None] = mapped_column(Text)
    cover_url: Mapped[str | None] = mapped_column(Text)
    # "#rrggbb" from the colour wheel, used only when there is no cover image.
    # The regex CHECK is in the SQL migration only (SQLite tests have no `~`).
    cover_color: Mapped[str | None] = mapped_column(String(7))
    # Long "About us" text (max 2000). `description` stays the short card blurb.
    about: Mapped[str | None] = mapped_column(Text)
    instagram_url: Mapped[str | None] = mapped_column(Text)
    facebook_url: Mapped[str | None] = mapped_column(Text)
    contact_email: Mapped[str | None] = mapped_column(Text)
    # Lets an executive keep the email for later use without showing it.
    contact_email_public: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default="true", default=True
    )


class ClubMember(Base):
    """Joins users to clubs. `executive` rows are the club's leadership.

    Since the club page redesign, a `member` row means the user *follows* the
    club (Follow fully replaced Join). We reuse this table instead of adding a
    `club_follows` table so existing members became followers with no data
    migration and every existing query on `club_members` keeps working."""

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


# Hard limit per club, checked by the API before insert. Keeps the gallery
# (and Supabase Storage use, once uploads land) bounded for the course project.
CLUB_MEDIA_LIMIT = 30


class ClubMedia(Base):
    """One gallery photo. Every photo is in the club's single gallery;
    `event_id` only tags it to an event so "Past events" can show that
    event's photos. Deleting the event clears the tag but keeps the photo."""

    __tablename__ = "club_media"
    __table_args__ = (Index("club_media_club_order_idx", "club_id", "sort_order", "id"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    club_id: Mapped[int] = mapped_column(
        ForeignKey("clubs.id", ondelete="CASCADE"), nullable=False
    )
    url: Mapped[str] = mapped_column(Text, nullable=False)
    caption: Mapped[str | None] = mapped_column(String(300))
    event_id: Mapped[int | None] = mapped_column(ForeignKey("events.id", ondelete="SET NULL"))
    # New photos go to the end (max + 1). Reordering is not built yet; the
    # column exists so it can be added without another migration.
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0", default=0)
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ClubMediaLike(Base):
    """A user liked a gallery photo. One row per (photo, user), so liking is
    idempotent and the count is a simple COUNT. Deleting the photo or the user
    removes their likes (cascade)."""

    __tablename__ = "club_media_likes"

    media_id: Mapped[int] = mapped_column(
        ForeignKey("club_media.id", ondelete="CASCADE"), primary_key=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ClubMediaSave(Base):
    """A user saved a gallery photo for themselves (Instagram-style bookmark).
    Private: only the user who saved it ever sees it. Where saved photos are
    listed (profile page) is decided later."""

    __tablename__ = "club_media_saves"

    media_id: Mapped[int] = mapped_column(
        ForeignKey("club_media.id", ondelete="CASCADE"), primary_key=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

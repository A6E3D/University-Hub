"""Club portfolio schemas (US-3.6 + the club page redesign).

Owner: Muhammad Abeed Hassan since 2026-11-24 (was Harris Massroor; the team
agreed the portfolio moved to Abeed). Changes to existing models are additive
only - new fields have defaults - so the current frontend keeps working until
it is switched to the new page.
"""

import re
from datetime import date, datetime
from typing import Annotated
from urllib.parse import urlparse
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator
from pydantic_core import PydanticCustomError

# --- Validation helpers for the editable page fields -----------------------
# Validation lives here (not only in the UI) because hiding inputs in the
# frontend is not protection; the API must refuse bad data on its own.

_HEX_RE = re.compile(r"^#[0-9a-fA-F]{6}$")
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
# Instagram usernames: letters, digits, "." and "_", up to 30 characters.
_IG_HANDLE_RE = re.compile(r"^[A-Za-z0-9._]{1,30}$")
# Facebook page names: letters, digits, "." and "-". 50 is a generous cap.
_FB_HANDLE_RE = re.compile(r"^[A-Za-z0-9.\-]{1,50}$")
_URL_MAX = 2000


def _blank_to_none(value: str | None) -> str | None:
    """Treat "" as "clear this field", so the edit window can send an empty
    input instead of needing a separate "remove" action."""
    if value is None:
        return None
    value = value.strip()
    return value or None


def _https_url(value: str | None) -> str | None:
    value = _blank_to_none(value)
    if value is None:
        return None
    parsed = urlparse(value)
    # https only: the page is served over https, so http images would be
    # blocked as mixed content, and it avoids javascript:/data: URLs.
    if parsed.scheme != "https" or not parsed.netloc or len(value) > _URL_MAX:
        raise PydanticCustomError("https_url", "Enter a full https:// link")
    return value


def _social_link(
    value: str | None,
    *,
    domains: tuple[str, ...],
    base: str,
    handle_re: re.Pattern[str],
    label: str,
) -> str | None:
    """Accept "@handle", "handle" or a profile URL and store one clean https
    link, so the page never has to guess what format was typed."""
    value = _blank_to_none(value)
    if value is None:
        return None
    # "@name" is always a handle. Otherwise it is a link if it has a path or
    # names the site; plain "name" (dots allowed, e.g. "usask.chess") is a
    # handle too.
    if value.startswith("@"):
        handle = value[1:]
    elif "/" not in value and not any(domain in value.lower() for domain in domains):
        handle = value
    else:
        url = value if "://" in value else f"https://{value}"
        parsed = urlparse(url)
        host = parsed.netloc.lower().removeprefix("www.").removeprefix("m.")
        if parsed.scheme not in ("http", "https") or host not in domains:
            raise PydanticCustomError("social_link", f"Enter an @handle or a {label} link")
        handle = parsed.path.strip("/").split("/")[0]
    if not handle_re.match(handle):
        raise PydanticCustomError("social_link", f"Enter an @handle or a {label} link")
    return f"{base}{handle}"


class ClubExecutiveOut(BaseModel):
    user_id: UUID
    full_name: str
    title: str | None


class ClubMemberOut(BaseModel):
    user_id: UUID
    full_name: str
    role: str
    title: str | None
    joined_on: datetime


class ClubEventRefOut(BaseModel):
    id: int
    title: str
    start_time: datetime
    # Added for the redesign (defaults keep the old shape valid). Only
    # upcoming events fill end_time/location_text: past events show date and
    # photo count only (plan decision), so they are left None there.
    end_time: datetime | None = None
    location_text: str | None = None
    # "cancelled" upcoming events stay on the page, crossed out.
    status: str = "published"
    # Gallery photos tagged to this event (used by the Past events list).
    photo_count: int = 0
    # Picture for the event card: the club's first gallery photo tagged to this
    # event, else the event's own poster, else None (card shows a placeholder).
    # The club's real photos win because they show what actually happened,
    # while seeded posters are random stock images.
    image_url: str | None = None


class ClubMediaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    url: str
    caption: str | None
    event_id: int | None
    sort_order: int
    created_at: datetime
    # Instagram-style reactions (defaults keep older callers valid). The
    # count is public; liked/saved are about the signed-in viewer only.
    like_count: int = 0
    liked_by_me: bool = False
    saved_by_me: bool = False


class ClubPortfolioOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str
    category: str
    status: str
    ratified_on: date | None
    executives: list[ClubExecutiveOut]
    members: list[ClubMemberOut]
    member_count: int
    is_member: bool
    upcoming_events: list[ClubEventRefOut]
    past_events: list[ClubEventRefOut]

    # --- Club page redesign (additive) ---
    logo_url: str | None = None
    cover_url: str | None = None
    cover_color: str | None = None
    about: str | None = None
    instagram_url: str | None = None
    facebook_url: str | None = None
    # None for viewers when the executive hid it; executives always see it so
    # the edit window can show the saved value.
    contact_email: str | None = None
    contact_email_public: bool = True
    # Followers = role 'member' rows only; executives are not counted.
    follower_count: int = 0
    is_following: bool = False
    # True only for this club's executives. General admins get False: they
    # cannot edit club pages (plan decision). UI hint only - every write
    # endpoint checks again.
    can_edit: bool = False
    # First 4 photos for the gallery strip, plus the total for "View all".
    gallery_preview: list[ClubMediaOut] = []
    photo_count: int = 0


class ClubMembershipOut(BaseModel):
    member_count: int
    members: list[ClubMemberOut]


class FollowOut(BaseModel):
    is_following: bool
    follower_count: int


class ClubPageUpdate(BaseModel):
    """PATCH /clubs/{id}/page. Partial: only fields that are sent change, and
    sending null or "" clears a field. `name` and `category` are not editable
    here on purpose - they were approved by an admin with the request."""

    description: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)] | None = None
    about: Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)] | None = None
    logo_url: str | None = None
    cover_url: str | None = None
    cover_color: str | None = None
    instagram_url: str | None = None
    facebook_url: str | None = None
    contact_email: str | None = None
    contact_email_public: bool | None = None

    @field_validator("about")
    @classmethod
    def _about(cls, v: str | None) -> str | None:
        return _blank_to_none(v)

    @field_validator("logo_url", "cover_url")
    @classmethod
    def _image_url(cls, v: str | None) -> str | None:
        return _https_url(v)

    @field_validator("cover_color")
    @classmethod
    def _cover_color(cls, v: str | None) -> str | None:
        v = _blank_to_none(v)
        if v is None:
            return None
        if not _HEX_RE.match(v):
            raise PydanticCustomError("hex_color", "Colour must be a hex value like #1a2b3c")
        # Lower-case so the same colour is always stored the same way.
        return v.lower()

    @field_validator("instagram_url")
    @classmethod
    def _instagram(cls, v: str | None) -> str | None:
        return _social_link(
            v,
            domains=("instagram.com", "instagr.am"),
            base="https://www.instagram.com/",
            handle_re=_IG_HANDLE_RE,
            label="Instagram",
        )

    @field_validator("facebook_url")
    @classmethod
    def _facebook(cls, v: str | None) -> str | None:
        return _social_link(
            v,
            domains=("facebook.com", "fb.com"),
            base="https://www.facebook.com/",
            handle_re=_FB_HANDLE_RE,
            label="Facebook",
        )

    @field_validator("contact_email")
    @classmethod
    def _email(cls, v: str | None) -> str | None:
        v = _blank_to_none(v)
        if v is None:
            return None
        v = v.lower()
        if not _EMAIL_RE.match(v) or len(v) > 254:
            raise PydanticCustomError("invalid_email", "Enter a valid email address")
        return v


class ClubMediaCreate(BaseModel):
    url: str
    caption: Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)] | None = None
    event_id: int | None = None

    @field_validator("url")
    @classmethod
    def _url(cls, v: str) -> str:
        url = _https_url(v)
        if url is None:
            raise PydanticCustomError("https_url", "Enter a full https:// link")
        return url

    @field_validator("caption")
    @classmethod
    def _caption(cls, v: str | None) -> str | None:
        return _blank_to_none(v)


class ClubMediaUpdate(BaseModel):
    """Partial, like ClubPageUpdate.

    `url` (Abeed, 2026-11-26) is only for a CROP of the same photo: the editor
    uploads the cropped version and points the photo at it, so its likes,
    saves, caption and event tag all stay - it's still the picture people
    liked. Swapping in a different picture is still delete + add (the UI
    offers no "replace" button), so likes never end up on a new image."""

    url: str | None = None
    caption: Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)] | None = None
    event_id: int | None = Field(default=None)

    @field_validator("url")
    @classmethod
    def _url(cls, v: str | None) -> str:
        # A photo can't be "un-set": only a real https link is accepted.
        url = _https_url(v)
        if url is None:
            raise PydanticCustomError("https_url", "Enter a full https:// link")
        return url

    @field_validator("caption")
    @classmethod
    def _caption(cls, v: str | None) -> str | None:
        return _blank_to_none(v)


class MediaReactionOut(BaseModel):
    """Result of like/unlike/save/unsave: the photo's real state afterwards,
    so the UI shows the server's count instead of guessing +1/-1."""

    media_id: int
    like_count: int
    liked_by_me: bool
    saved_by_me: bool

"""Profile page schemas (/profile). Owner: Muhammad Abeed Hassan.

The profile is private to its owner (Abeed, 2026-11-25), so everything here
is "about me": nothing on it is shown to other users.
"""

from datetime import datetime
from pydantic import BaseModel, field_validator

# Same https-only and "blank = clear" rules as the club page's images, so a
# profile picture behaves exactly like a club logo.
from backend.api_types.club_portfolio import ClubMediaOut, _https_url
from backend.api_types.clubs import ClubSummaryOut

class ProfilePageUpdate(BaseModel):
    """PATCH /users/me/page. Partial like the club page: only fields that are
    sent change; null or "" clears. Name, major and year are edited through
    the existing PATCH /users/me (Shabab's), so there's one place for each."""

    avatar_url: str | None = None
    cover_url: str | None = None

    @field_validator("avatar_url", "cover_url")
    @classmethod
    def _image(cls, v: str | None) -> str | None:
        return _https_url(v)


class ProfileFieldsOut(BaseModel):
    avatar_url: str | None
    cover_url: str | None


class ClubRef(BaseModel):
    """Enough of a club to show its name and logo next to a photo or event."""

    id: int
    name: str
    category: str
    logo_url: str | None


class EventRef(BaseModel):
    id: int
    title: str
    start_time: datetime


class ProfilePhotoOut(ClubMediaOut):
    """A liked or saved photo. Photos on a profile come from many clubs, so
    each one carries its club (and event) instead of relying on the page."""

    club: ClubRef
    event: EventRef | None = None


class ProfileEventOut(BaseModel):
    id: int
    title: str
    start_time: datetime
    end_time: datetime
    location_text: str
    # First club photo tagged to the event, else its poster (same rule as
    # the club page's event cards).
    image_url: str | None
    club: ClubRef
    # Why it's on my profile: I said "I'm going", and/or I follow the club.
    going: bool
    from_followed_club: bool


class ProfilePageOut(BaseModel):
    # "Your clubs" (Abeed, 2026-11-26): approved clubs I'm an executive of,
    # A-Z. Empty for everyone who doesn't run a club, and the page then hides
    # the section. Executives aren't followers (different member role), so
    # these never repeat in `following`.
    managing: list[ClubSummaryOut] = []
    following: list[ClubSummaryOut]
    # "Clubs you might like": approved clubs in my interest categories that I
    # don't follow or run yet, most followed first (popular clubs if I picked
    # no interests). Same card shape as the directory, so Follow works there.
    suggested: list[ClubSummaryOut]
    # Upcoming AND live, soonest first. The page splits them into "Happening
    # now" and "Upcoming" with the same start/end rule as the club page.
    events: list[ProfileEventOut]
    liked: list[ProfilePhotoOut]
    saved: list[ProfilePhotoOut]

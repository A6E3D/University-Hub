from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator

CampusRole = Literal["student", "staff", "faculty", "other"]
YearOfStudy = Literal["1", "2", "3", "4", "5+", "grad"]

# Same as the club categories, so interests can match clubs and events later.
INTERESTS = ("Academic", "Cultural", "Sports", "Arts", "Technology", "Social", "Volunteer", "Other")


class ProfileFields(BaseModel):
    """What the setup wizard asks after `full_name`. All optional."""

    pronouns: str | None = Field(default=None, max_length=40)
    campus_role: CampusRole | None = None
    program: str | None = Field(default=None, max_length=100)
    year_of_study: YearOfStudy | None = None
    interests: list[str] = Field(default_factory=list, max_length=len(INTERESTS))

    @field_validator("pronouns", "program", mode="before")
    @classmethod
    def blank_to_none(cls, value: object) -> object:
        if isinstance(value, str):
            value = value.strip()
            return value or None
        return value

    @field_validator("interests")
    @classmethod
    def known_interests(cls, value: list[str]) -> list[str]:
        unknown = [v for v in value if v not in INTERESTS]
        if unknown:
            raise ValueError(f"Unknown interest: {unknown[0]}")
        return list(dict.fromkeys(value))  # drop duplicates, keep order

    @model_validator(mode="after")
    def year_only_for_students(self) -> "ProfileFields":
        if self.campus_role != "student":
            self.year_of_study = None
        return self


class UserCreate(ProfileFields):
    """POST /users/me - the wizard's final step for a brand-new account."""

    full_name: str = Field(min_length=1, max_length=100)

    @field_validator("full_name", mode="before")
    @classmethod
    def strip_name(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


class UserUpdate(ProfileFields):
    """PATCH /users/me - the wizard for an existing profile (and, later, the
    profile page). Replaces every profile field."""

    full_name: str = Field(min_length=1, max_length=100)

    @field_validator("full_name", mode="before")
    @classmethod
    def strip_name(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


class UserOut(BaseModel):
    id: UUID
    email: str
    full_name: str
    role: str
    # True when the user is an executive of at least one approved club.
    manages_clubs: bool
    pronouns: str | None
    campus_role: CampusRole | None
    program: str | None
    year_of_study: YearOfStudy | None
    interests: list[str]
    # NULL until the setup wizard is finished; the frontend sends them to it.
    onboarded_at: datetime | None
    created_at: datetime
    # Profile page (Abeed, additive with defaults): shown in the account menu
    # (profile picture) and on /profile.
    avatar_url: str | None = None
    cover_url: str | None = None

    model_config = {"from_attributes": True}

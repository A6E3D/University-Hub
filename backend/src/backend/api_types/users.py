from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


class UserCreate(BaseModel):
    full_name: str


class UserOut(BaseModel):
    id: UUID
    email: str
    full_name: str
    role: str
    # True when the user is an executive of at least one approved club.
    manages_clubs: bool
    created_at: datetime

    model_config = {"from_attributes": True}

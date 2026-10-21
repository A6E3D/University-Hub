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
    is_club_admin: bool
    created_at: datetime

    model_config = {"from_attributes": True}

"""Owner: Borhan Uddin (see docs/team-plan.md §3.3)."""

from pydantic import BaseModel


class BuildingOut(BaseModel):
    id: int
    name: str
    code: str | None
    latitude: float
    longitude: float

    model_config = {"from_attributes": True}

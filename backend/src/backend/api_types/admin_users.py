"""Admin user-management schemas - docs/team-plan.md §5.3. Owner: Muhammad Abeed Hassan."""

from uuid import UUID

from pydantic import BaseModel


class AdminUserOut(BaseModel):
    id: UUID
    email: str
    full_name: str
    role: str
    executive_of: list[str]

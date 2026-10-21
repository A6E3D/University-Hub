"""General admin user management (is_club_admin) - §5.3. Owner: Muhammad Abeed Hassan (see docs/team-plan.md §3.3)."""

from fastapi import APIRouter, Depends

from backend.deps import get_current_profile, require_admin

router = APIRouter(prefix="/admin/users", tags=["admin: users"], dependencies=[Depends(require_admin)])

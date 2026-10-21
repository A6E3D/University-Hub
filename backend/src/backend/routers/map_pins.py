"""Club admins placing/moving event pins (US-4.2) - §5.5. Owner: Muhammad Abeed Hassan (see docs/team-plan.md §3.3)."""

from fastapi import APIRouter, Depends

from backend.deps import get_current_profile

router = APIRouter(prefix="/map", tags=["map pins"], dependencies=[Depends(get_current_profile)])

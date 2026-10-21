"""Campus map event pins (US-4.1A, 4.2A) - §5.5. Owner: Borhan Uddin (see docs/team-plan.md §3.3)."""

from fastapi import APIRouter, Depends

from backend.deps import get_current_profile

router = APIRouter(prefix="/map", tags=["map"], dependencies=[Depends(get_current_profile)])

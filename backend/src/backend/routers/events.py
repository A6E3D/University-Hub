"""Events (US-1.1A, 1.2A, event management) - §5.2. Owner: Borhan Uddin (see docs/team-plan.md §3.3)."""

from fastapi import APIRouter, Depends

from backend.deps import get_current_profile

router = APIRouter(prefix="/events", tags=["events"], dependencies=[Depends(get_current_profile)])

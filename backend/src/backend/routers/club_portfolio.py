"""Club portfolio (US-3.6) - §5.3. Declare `club_id: int` path params so
`/clubs/requests/mine` in routers/clubs.py never matches here. Owner: Harris Massroor (see docs/team-plan.md §3.3)."""

from fastapi import APIRouter, Depends

from backend.deps import get_current_profile

router = APIRouter(prefix="/clubs", tags=["club portfolio"], dependencies=[Depends(get_current_profile)])

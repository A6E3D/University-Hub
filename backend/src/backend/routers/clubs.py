"""Club requests, directory, and admin approval (US-3.4) - §5.3. Owner: Muhammad Abeed Hassan (see docs/team-plan.md §3.3)."""

from fastapi import APIRouter, Depends

from backend.deps import get_current_profile, require_admin

router = APIRouter(prefix="/clubs", tags=["clubs"], dependencies=[Depends(get_current_profile)])
admin_router = APIRouter(prefix="/admin/clubs", tags=["admin: clubs"], dependencies=[Depends(require_admin)])

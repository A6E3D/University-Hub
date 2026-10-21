"""Incident reports, heat map, votes, moderation (US-2.1A-2.3A) - §5.4. Owner: Mir Shabab Hasnat (see docs/team-plan.md §3.3)."""

from fastapi import APIRouter, Depends

from backend.deps import get_current_profile, require_admin

router = APIRouter(prefix="/incidents", tags=["incidents"], dependencies=[Depends(get_current_profile)])
admin_router = APIRouter(prefix="/admin/incidents", tags=["admin: incidents"], dependencies=[Depends(require_admin)])

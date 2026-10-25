"""Incident reports, heat map, votes, moderation (US-2.1A-2.3A) - §5.4. Owner: Mir Shabab Hasnat (see docs/team-plan.md §3.3)."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.incidents import (
    IncidentCategoryOut,
    IncidentCreate,
    IncidentCreated,
    MyIncidentOut,
    incident_reference,
)
from backend.db_helper import get_db
from backend.deps import get_current_profile, require_admin
from backend.models import IncidentCategory, User
from backend.services import incidents as service

router = APIRouter(prefix="/incidents", tags=["incidents"], dependencies=[Depends(get_current_profile)])
admin_router = APIRouter(prefix="/admin/incidents", tags=["admin: incidents"], dependencies=[Depends(require_admin)])


@router.get("/categories", response_model=list[IncidentCategoryOut])
async def list_categories(db: AsyncSession = Depends(get_db)) -> list[IncidentCategory]:
    return await service.list_categories(db)


@router.post("", response_model=IncidentCreated, status_code=status.HTTP_201_CREATED)
async def create_incident(
    body: IncidentCreate,
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> IncidentCreated:
    report = await service.create_report(db, profile, body)
    return IncidentCreated(
        id=report.id,
        reference=incident_reference(report.id),
        moderation_status=report.moderation_status,
    )


@router.get("/mine", response_model=list[MyIncidentOut])
async def list_my_incidents(
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> list[MyIncidentOut]:
    return await service.list_my_reports(db, profile)

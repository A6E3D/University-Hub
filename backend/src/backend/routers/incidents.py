"""Incident reports, heat map, votes, moderation (US-2.1A-2.3A) - §5.4. Owner: Mir Shabab Hasnat (see docs/team-plan.md §3.3)."""

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.incidents import (
    HeatmapOut,
    IncidentCategoryOut,
    IncidentCreate,
    IncidentCreated,
    IncidentFilters,
    MyIncidentOut,
    Severity,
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


def incident_filters(
    category_id: int | None = None,
    severity: Severity | None = None,
    from_: date | None = Query(None, alias="from", description="Inclusive, campus-local date"),
    to: date | None = Query(None, description="Inclusive, campus-local date"),
) -> IncidentFilters:
    if from_ is not None and to is not None and from_ > to:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=[{"loc": ["query", "to"], "msg": "'to' must be on or after 'from'", "type": "value_error"}],
        )
    return IncidentFilters(category_id=category_id, severity=severity, from_=from_, to=to)


@router.get("/heatmap", response_model=HeatmapOut)
async def get_heatmap(
    filters: IncidentFilters = Depends(incident_filters),
    db: AsyncSession = Depends(get_db),
) -> HeatmapOut:
    return await service.heatmap(db, filters)

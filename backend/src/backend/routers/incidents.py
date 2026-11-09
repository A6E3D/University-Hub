"""Incident reports, heat map, votes, moderation (US-2.1A-2.3A) - §5.4. Owner: Mir Shabab Hasnat (see docs/team-plan.md §3.3)."""

from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.incidents import (
    AdminIncidentOut,
    BuildingSummaryOut,
    HeatmapOut,
    IncidentCategoryOut,
    IncidentCreate,
    IncidentCreated,
    IncidentDetailOut,
    IncidentFilters,
    IncidentListItem,
    IncidentModerationOut,
    MyIncidentOut,
    ResolutionIn,
    ResolutionOut,
    Severity,
    VoteIn,
    VoteOut,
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


@router.get("", response_model=list[IncidentListItem])
async def list_incidents(
    filters: IncidentFilters = Depends(incident_filters),
    db: AsyncSession = Depends(get_db),
) -> list[IncidentListItem]:
    """Approved reports, newest first, with the same filters as the heat map."""
    return await service.list_approved(db, filters)


@router.get("/heatmap", response_model=HeatmapOut)
async def get_heatmap(
    filters: IncidentFilters = Depends(incident_filters),
    db: AsyncSession = Depends(get_db),
) -> HeatmapOut:
    return await service.heatmap(db, filters)


@router.get("/summary", response_model=BuildingSummaryOut)
async def get_building_summary(
    building_id: int,
    filters: IncidentFilters = Depends(incident_filters),
    db: AsyncSession = Depends(get_db),
) -> BuildingSummaryOut:
    return await service.building_summary(db, building_id, filters)


# `/{report_id}` routes stay last, after every fixed path like /heatmap.
@router.get("/{report_id}", response_model=IncidentDetailOut)
async def get_incident(
    report_id: int,
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> IncidentDetailOut:
    return await service.get_detail(db, report_id, profile)


@router.put("/{report_id}/vote", response_model=VoteOut)
async def vote_on_incident(
    report_id: int,
    body: VoteIn,
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> VoteOut:
    return await service.vote(db, report_id, profile, body.value)


@admin_router.get("", response_model=list[AdminIncidentOut])
async def list_incidents_for_moderation(
    moderation_status: Literal["pending", "approved", "rejected"] = "pending",
    db: AsyncSession = Depends(get_db),
) -> list[AdminIncidentOut]:
    return await service.list_for_moderation(db, moderation_status)


@admin_router.post("/{report_id}/approve", response_model=IncidentModerationOut)
async def approve_incident(report_id: int, db: AsyncSession = Depends(get_db)) -> IncidentModerationOut:
    report = await service.approve(db, report_id)
    return IncidentModerationOut(
        id=report.id, reference=incident_reference(report.id), moderation_status=report.moderation_status
    )


@admin_router.patch("/{report_id}/status", response_model=ResolutionOut)
async def set_incident_status(
    report_id: int, body: ResolutionIn, db: AsyncSession = Depends(get_db)
) -> ResolutionOut:
    report = await service.set_resolution(db, report_id, body.resolution_status)
    return ResolutionOut(
        id=report.id, reference=incident_reference(report.id), resolution_status=report.resolution_status
    )


@admin_router.delete("/{report_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_incident(report_id: int, db: AsyncSession = Depends(get_db)) -> Response:
    await service.delete_report(db, report_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

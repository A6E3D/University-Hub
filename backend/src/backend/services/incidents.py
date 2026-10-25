"""Incident business logic. Owner: Mir Shabab Hasnat (see docs/team-plan.md §3.3)."""

from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status
from sqlalchemy import Select, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.incidents import (
    HeatmapOut,
    HeatmapPoint,
    IncidentCreate,
    IncidentFilters,
    MyIncidentOut,
    incident_reference,
)
from backend.models import Building, IncidentCategory, IncidentReport, User


# Date filters are whole days on campus (Saskatchewan has no DST).
CAMPUS_TZ = ZoneInfo("America/Regina")

HEAT_WEIGHT = {"low": 0.4, "medium": 0.7, "high": 1.0}


def _field_error(field: str, message: str) -> HTTPException:
    """A 422 in FastAPI's own validation-error shape, so the frontend maps
    database-backed checks onto fields the same way as Pydantic's."""
    return HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        detail=[{"loc": ["body", field], "msg": message, "type": "value_error"}],
    )


async def list_categories(db: AsyncSession) -> list[IncidentCategory]:
    return list((await db.scalars(select(IncidentCategory).order_by(IncidentCategory.id))).all())


async def create_report(db: AsyncSession, reporter: User, body: IncidentCreate) -> IncidentReport:
    if await db.get(IncidentCategory, body.category_id) is None:
        raise _field_error("category_id", "Unknown category")
    if body.building_id is not None and await db.get(Building, body.building_id) is None:
        raise _field_error("building_id", "Unknown building")

    report = IncidentReport(
        # Always the verified caller, never anything from the request body.
        reporter_id=reporter.id,
        is_anonymous=body.is_anonymous,
        category_id=body.category_id,
        reported_severity=body.severity,
        severity=body.severity,
        description=body.description,
        occurred_at=body.occurred_at,
        location_text=body.location_text,
        building_id=body.building_id,
        latitude=body.latitude,
        longitude=body.longitude,
        report_type="form",
        moderation_status="pending",
    )
    db.add(report)
    await db.commit()
    await db.refresh(report)
    return report


async def list_my_reports(db: AsyncSession, reporter: User) -> list[MyIncidentOut]:
    rows = await db.execute(
        select(IncidentReport, IncidentCategory.name, Building.name)
        .join(IncidentCategory, IncidentCategory.id == IncidentReport.category_id)
        .outerjoin(Building, Building.id == IncidentReport.building_id)
        .where(IncidentReport.reporter_id == reporter.id)
        .order_by(IncidentReport.created_at.desc())
    )
    return [
        MyIncidentOut(
            id=report.id,
            reference=incident_reference(report.id),
            category=category_name,
            severity=report.severity,
            reported_severity=report.reported_severity,
            description=report.description,
            occurred_at=report.occurred_at,
            location_text=report.location_text,
            building_name=building_name,
            moderation_status=report.moderation_status,
            resolution_status=report.resolution_status,
            is_anonymous=report.is_anonymous,
            created_at=report.created_at,
        )
        for report, category_name, building_name in rows.all()
    ]


def _start_of_day(day: date) -> datetime:
    return datetime.combine(day, time.min, tzinfo=CAMPUS_TZ)


def apply_filters(query: Select, filters: IncidentFilters) -> Select:
    """Approved reports matching every given filter (combined with AND)."""
    query = query.where(IncidentReport.moderation_status == "approved")
    if filters.category_id is not None:
        query = query.where(IncidentReport.category_id == filters.category_id)
    if filters.severity is not None:
        query = query.where(IncidentReport.severity == filters.severity)
    if filters.from_ is not None:
        query = query.where(IncidentReport.occurred_at >= _start_of_day(filters.from_))
    if filters.to is not None:
        # Inclusive: everything before the start of the following day.
        query = query.where(IncidentReport.occurred_at < _start_of_day(filters.to + timedelta(days=1)))
    return query


async def heatmap(db: AsyncSession, filters: IncidentFilters) -> HeatmapOut:
    query = apply_filters(
        select(IncidentReport.id, IncidentReport.latitude, IncidentReport.longitude, IncidentReport.severity),
        filters,
    )
    points = [
        HeatmapPoint(id=id_, latitude=lat, longitude=lng, severity=severity, weight=HEAT_WEIGHT[severity])
        for id_, lat, lng, severity in (await db.execute(query)).all()
    ]
    return HeatmapOut(count=len(points), points=points)

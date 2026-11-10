"""Incident business logic. Owner: Mir Shabab Hasnat (see docs/team-plan.md §3.3)."""

from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status
from sqlalchemy import Select, delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.incidents import (
    AdminIncidentOut,
    BuildingRef,
    BuildingSummaryOut,
    HeatmapOut,
    HeatmapPoint,
    IncidentCreate,
    IncidentDetailOut,
    IncidentFilters,
    IncidentListItem,
    MyIncidentOut,
    VoteOut,
    incident_reference,
)
from backend.models import Building, IncidentCategory, IncidentReport, IncidentVote, User


# Date filters are whole days on campus (Saskatchewan has no DST).
CAMPUS_TZ = ZoneInfo("America/Regina")

HEAT_WEIGHT = {"low": 0.4, "medium": 0.7, "high": 1.0}

SEVERITY_ORDER = ("low", "medium", "high")
# Net votes needed to move severity one level (docs/team-plan.md §4).
VOTE_SHIFT = 5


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
        report_type=body.report_type,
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
        .order_by(IncidentReport.created_at.desc(), IncidentReport.id.desc())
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
        select(
            IncidentReport.id,
            IncidentReport.latitude,
            IncidentReport.longitude,
            IncidentReport.severity,
            IncidentReport.resolution_status,
            IncidentCategory.name,
            Building.name,
            IncidentReport.location_text,
            IncidentReport.occurred_at,
        )
        .join(IncidentCategory, IncidentCategory.id == IncidentReport.category_id)
        .outerjoin(Building, Building.id == IncidentReport.building_id)
        .order_by(IncidentReport.occurred_at.desc(), IncidentReport.id.desc()),
        filters,
    )
    points = [
        HeatmapPoint(
            id=id_,
            latitude=lat,
            longitude=lng,
            severity=severity,
            weight=HEAT_WEIGHT[severity],
            resolution_status=resolution_status,
            category=category,
            building_name=building_name,
            location_text=location_text,
            occurred_at=occurred_at,
        )
        for (
            id_,
            lat,
            lng,
            severity,
            resolution_status,
            category,
            building_name,
            location_text,
            occurred_at,
        ) in (await db.execute(query)).all()
    ]
    return HeatmapOut(count=len(points), points=points)


async def list_approved(db: AsyncSession, filters: IncidentFilters) -> list[IncidentListItem]:
    upvotes = (
        select(func.count())
        .select_from(IncidentVote)
        .where(IncidentVote.report_id == IncidentReport.id, IncidentVote.value == 1)
        .correlate(IncidentReport)
        .scalar_subquery()
    )
    query = apply_filters(
        select(IncidentReport, IncidentCategory.name, Building.name, upvotes)
        .join(IncidentCategory, IncidentCategory.id == IncidentReport.category_id)
        .outerjoin(Building, Building.id == IncidentReport.building_id)
        .order_by(IncidentReport.occurred_at.desc(), IncidentReport.id.desc()),
        filters,
    )
    return [
        IncidentListItem(
            id=report.id,
            reference=incident_reference(report.id),
            category=category_name,
            severity=report.severity,
            description=report.description,
            occurred_at=report.occurred_at,
            building_name=building_name,
            location_text=report.location_text,
            resolution_status=report.resolution_status,
            reports=1 + up,
        )
        for report, category_name, building_name, up in (await db.execute(query)).all()
    ]


def severity_from_votes(reported_severity: str, score: int) -> str:
    """`reported_severity` shifted one level up at net votes >= +5, one level
    down at <= -5, clamped to low..high."""
    level = SEVERITY_ORDER.index(reported_severity)
    if score >= VOTE_SHIFT:
        level += 1
    elif score <= -VOTE_SHIFT:
        level -= 1
    return SEVERITY_ORDER[max(0, min(level, len(SEVERITY_ORDER) - 1))]


def _not_found() -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found")


async def _vote_score(db: AsyncSession, report_id: int) -> int:
    score = await db.scalar(
        select(func.coalesce(func.sum(IncidentVote.value), 0)).where(IncidentVote.report_id == report_id)
    )
    return int(score or 0)


async def get_detail(db: AsyncSession, report_id: int, viewer: User) -> IncidentDetailOut:
    report = await db.get(IncidentReport, report_id)
    # Unapproved reports are only visible to their reporter and admins.
    if report is None or (
        report.moderation_status != "approved" and viewer.role != "admin" and report.reporter_id != viewer.id
    ):
        raise _not_found()

    category = await db.get(IncidentCategory, report.category_id)
    building = await db.get(Building, report.building_id) if report.building_id is not None else None
    score, upvotes, downvotes, my_vote = (
        await db.execute(
            select(
                func.coalesce(func.sum(IncidentVote.value), 0),
                func.count().filter(IncidentVote.value == 1),
                func.count().filter(IncidentVote.value == -1),
                func.coalesce(func.max(IncidentVote.value).filter(IncidentVote.user_id == viewer.id), 0),
            ).where(IncidentVote.report_id == report_id)
        )
    ).one()

    return IncidentDetailOut(
        id=report.id,
        reference=incident_reference(report.id),
        category=category.name,
        is_dangerous=category.is_dangerous,
        severity=report.severity,
        reported_severity=report.reported_severity,
        description=report.description,
        occurred_at=report.occurred_at,
        location_text=report.location_text,
        building_name=building.name if building else None,
        latitude=report.latitude,
        longitude=report.longitude,
        moderation_status=report.moderation_status,
        resolution_status=report.resolution_status,
        created_at=report.created_at,
        score=int(score),
        upvotes=upvotes,
        downvotes=downvotes,
        my_vote=int(my_vote),
    )


async def vote(db: AsyncSession, report_id: int, voter: User, value: int) -> VoteOut:
    """Sets (or with 0, removes) the caller's vote and recalculates severity,
    all in one transaction."""
    # Lock the report row so concurrent votes recalculate one at a time.
    report = await db.get(IncidentReport, report_id, with_for_update=True)
    if report is None or report.moderation_status != "approved":
        raise _not_found()

    if value == 0:
        await db.execute(
            delete(IncidentVote).where(IncidentVote.report_id == report_id, IncidentVote.user_id == voter.id)
        )
    else:
        stmt = insert(IncidentVote).values(report_id=report_id, user_id=voter.id, value=value)
        await db.execute(
            stmt.on_conflict_do_update(
                index_elements=[IncidentVote.report_id, IncidentVote.user_id], set_={"value": value}
            )
        )

    score = await _vote_score(db, report_id)
    report.severity = severity_from_votes(report.reported_severity, score)
    await db.commit()
    return VoteOut(score=score, my_vote=value, severity=report.severity)


async def list_for_moderation(db: AsyncSession, moderation_status: str) -> list[AdminIncidentOut]:
    rows = await db.execute(
        select(IncidentReport, IncidentCategory.name, Building.name, User.full_name)
        .join(IncidentCategory, IncidentCategory.id == IncidentReport.category_id)
        .outerjoin(Building, Building.id == IncidentReport.building_id)
        .join(User, User.id == IncidentReport.reporter_id)
        .where(IncidentReport.moderation_status == moderation_status)
        .order_by(IncidentReport.created_at.desc(), IncidentReport.id.desc())
    )
    return [
        AdminIncidentOut(
            id=report.id,
            reference=incident_reference(report.id),
            category=category_name,
            severity=report.severity,
            reported_severity=report.reported_severity,
            description=report.description,
            occurred_at=report.occurred_at,
            location_text=report.location_text,
            building_name=building_name,
            latitude=report.latitude,
            longitude=report.longitude,
            reporter_name="Anonymous" if report.is_anonymous else reporter_name,
            is_anonymous=report.is_anonymous,
            report_type=report.report_type,
            moderation_status=report.moderation_status,
            resolution_status=report.resolution_status,
            created_at=report.created_at,
        )
        for report, category_name, building_name, reporter_name in rows.all()
    ]


async def approve(db: AsyncSession, report_id: int) -> IncidentReport:
    report = await db.get(IncidentReport, report_id)
    if report is None:
        raise _not_found()
    report.moderation_status = "approved"
    await db.commit()
    await db.refresh(report)
    return report


async def set_resolution(db: AsyncSession, report_id: int, resolution_status: str) -> IncidentReport:
    """Admins move a report through submitted -> in progress -> resolved (in
    any order, so a mistake can be undone). Pending reports can't be tracked
    until they're approved."""
    report = await db.get(IncidentReport, report_id)
    if report is None:
        raise _not_found()
    if report.moderation_status != "approved":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Approve this report before tracking its status")
    report.resolution_status = resolution_status
    await db.commit()
    await db.refresh(report)
    return report


async def delete_report(db: AsyncSession, report_id: int) -> None:
    report = await db.get(IncidentReport, report_id)
    if report is None:
        raise _not_found()
    # Votes go with it (ON DELETE CASCADE).
    await db.delete(report)
    await db.commit()


async def building_summary(db: AsyncSession, building_id: int, filters: IncidentFilters) -> BuildingSummaryOut:
    building = await db.get(Building, building_id)
    if building is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Building not found")

    # Anonymous reports count toward both numbers; only the counts leave here.
    total, unique = (
        await db.execute(
            apply_filters(
                select(func.count(), func.count(func.distinct(IncidentReport.reporter_id))),
                filters,
            ).where(IncidentReport.building_id == building_id)
        )
    ).one()
    return BuildingSummaryOut(
        building=BuildingRef(id=building.id, name=building.name), total_reports=total, unique_reporters=unique
    )

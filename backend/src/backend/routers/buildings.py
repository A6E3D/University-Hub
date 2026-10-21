"""Campus buildings. Owner: Borhan Uddin (see docs/team-plan.md §3.3)."""

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.buildings import BuildingOut
from backend.db_helper import get_db
from backend.deps import get_current_profile
from backend.models import Building

router = APIRouter(prefix="/buildings", tags=["buildings"], dependencies=[Depends(get_current_profile)])


@router.get("", response_model=list[BuildingOut])
async def list_buildings(db: AsyncSession = Depends(get_db)) -> list[Building]:
    return list((await db.scalars(select(Building).order_by(Building.name))).all())

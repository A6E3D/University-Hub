"""Club requests, directory, and admin approval (US-3.4) - §5.3. Owner: Muhammad Abeed Hassan (see docs/team-plan.md §3.3)."""

from typing import Literal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.clubs import (
    ClubCategory,
    ClubRequestCreate,
    ClubRequestOut,
    ClubSummaryOut,
    RejectBody,
)
from backend.db_helper import get_db
from backend.deps import get_current_profile, require_admin
from backend.models import User
from backend.services import clubs as club_service

router = APIRouter(prefix="/clubs", tags=["clubs"], dependencies=[Depends(get_current_profile)])
admin_router = APIRouter(prefix="/admin/clubs", tags=["admin: clubs"], dependencies=[Depends(require_admin)])


@router.post("", response_model=ClubRequestOut, status_code=status.HTTP_201_CREATED)
async def request_club(
    body: ClubRequestCreate,
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> ClubRequestOut:
    club = await club_service.create_club_request(db, profile, body)
    return (await club_service.to_request_out(db, [club]))[0]


@router.get("", response_model=list[ClubSummaryOut])
async def list_clubs(
    q: str | None = Query(default=None, max_length=100),
    category: ClubCategory | None = None,
    following: bool = False,
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> list[ClubSummaryOut]:
    return await club_service.list_approved_clubs(
        db, q, category, viewer=profile, following_only=following
    )


# Declared here (this router is registered before club_portfolio) so the
# literal path wins over GET /clubs/{club_id}, which would otherwise try to
# parse "following" as an int and return 422.
@router.get("/following", response_model=list[ClubSummaryOut])
async def list_followed_clubs(
    profile: User = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> list[ClubSummaryOut]:
    """Clubs the caller follows: the directory's Following tab, and later
    the profile page."""
    return await club_service.list_approved_clubs(
        db, None, None, viewer=profile, following_only=True
    )


@router.get("/requests/mine", response_model=list[ClubRequestOut])
async def my_requests(
    profile: User = Depends(get_current_profile), db: AsyncSession = Depends(get_db)
) -> list[ClubRequestOut]:
    return await club_service.list_my_requests(db, profile)


@admin_router.get("", response_model=list[ClubRequestOut])
async def list_requests(
    request_status: Literal["pending", "approved", "rejected"] = Query(default="pending", alias="status"),
    db: AsyncSession = Depends(get_db),
) -> list[ClubRequestOut]:
    return await club_service.list_requests_by_status(db, request_status)


@admin_router.post("/{club_id}/approve", response_model=ClubRequestOut)
async def approve(
    club_id: int, admin: User = Depends(require_admin), db: AsyncSession = Depends(get_db)
) -> ClubRequestOut:
    return await club_service.approve_request(db, admin, club_id)


@admin_router.post("/{club_id}/reject", response_model=ClubRequestOut)
async def reject(
    club_id: int,
    body: RejectBody,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> ClubRequestOut:
    return await club_service.reject_request(db, admin, club_id, body.reason)

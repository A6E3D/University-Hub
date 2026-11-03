"""General admin user management (is_club_admin) - §5.3. Owner: Muhammad Abeed Hassan (see docs/team-plan.md §3.3)."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.admin_users import AdminUserOut, ClubAdminPatch
from backend.db_helper import get_db
from backend.deps import require_admin
from backend.models import Club, ClubMember, User

router = APIRouter(prefix="/admin/users", tags=["admin: users"], dependencies=[Depends(require_admin)])


async def _executive_of(db: AsyncSession, user_ids: list[UUID]) -> dict[UUID, list[str]]:
    """Names of the APPROVED clubs each user is an executive of."""
    if not user_ids:
        return {}
    rows = await db.execute(
        select(ClubMember.user_id, Club.name)
        .join(Club, Club.id == ClubMember.club_id)
        .where(
            ClubMember.user_id.in_(user_ids),
            ClubMember.role == "executive",
            Club.status == "approved",
        )
        .order_by(Club.name)
    )
    out: dict[UUID, list[str]] = {}
    for user_id, name in rows.all():
        out.setdefault(user_id, []).append(name)
    return out


def _to_out(user: User, executive_of: dict[UUID, list[str]]) -> AdminUserOut:
    return AdminUserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        is_club_admin=user.is_club_admin,
        executive_of=executive_of.get(user.id, []),
    )


@router.get("", response_model=list[AdminUserOut])
async def search_users(
    q: str | None = Query(default=None, max_length=100),
    db: AsyncSession = Depends(get_db),
) -> list[AdminUserOut]:
    query = select(User).order_by(User.full_name, User.email).limit(50)
    if q and q.strip():
        term = q.strip()
        query = query.where(
            or_(User.full_name.icontains(term, autoescape=True), User.email.icontains(term, autoescape=True))
        )
    users = list((await db.scalars(query)).all())
    execs = await _executive_of(db, [u.id for u in users])
    return [_to_out(u, execs) for u in users]


@router.patch("/{user_id}", response_model=AdminUserOut)
async def set_club_admin(
    user_id: UUID,
    body: ClubAdminPatch,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> AdminUserOut:
    if user_id == admin.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You can't change your own club admin access")
    user = await db.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    user.is_club_admin = body.is_club_admin
    await db.commit()
    await db.refresh(user)
    return _to_out(user, await _executive_of(db, [user.id]))

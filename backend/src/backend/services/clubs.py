"""Business logic for club requests, the directory and admin review (US-3.4).

Owner: Muhammad Abeed Hassan (see docs/team-plan.md §3.3).
"""

from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status
from sqlalchemy import case, exists, func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api_types.clubs import (
    ClubRequestCreate,
    ClubRequestOut,
    ClubSummaryOut,
    ExecutiveOut,
    UserRef,
)
from backend.models import Club, ClubMember, User

FOUNDER_TITLE = "Founder"


def _field_error(index: int, message: str) -> HTTPException:
    """422 in FastAPI's own shape, so the frontend can map it to the field."""
    return HTTPException(
        status_code=422,
        detail=[
            {
                "loc": ["body", "executives", index, "email"],
                "msg": message,
                "type": "value_error",
            }
        ],
    )


async def create_club_request(db: AsyncSession, requester: User, body: ClubRequestCreate) -> Club:
    existing = await db.scalar(select(Club).where(func.lower(Club.name) == body.name.lower()))
    # A requester may resubmit their own rejected request; any other clash is a 409.
    if existing is not None and not (
        existing.status == "rejected" and existing.requested_by == requester.id
    ):
        raise HTTPException(status.HTTP_409_CONFLICT, "A club with that name already exists")

    emails = [e.email for e in body.executives]
    seen: set[str] = set()
    for i, email in enumerate(emails):
        if email in seen:
            raise _field_error(i, f"{email} is listed more than once")
        seen.add(email)

    users = (
        await db.scalars(select(User).where(func.lower(User.email).in_(emails)))
    ).all()
    by_email = {u.email.lower(): u for u in users}
    for i, email in enumerate(emails):
        if email not in by_email:
            raise _field_error(i, f"No user is registered with the email {email}")

    if existing is None:
        club = Club(
            name=body.name,
            description=body.description,
            category=body.category,
            status="pending",
            requested_by=requester.id,
        )
        db.add(club)
        await db.flush()
    else:
        club = existing
        club.name = body.name
        club.description = body.description
        club.category = body.category
        club.status = "pending"
        club.rejection_reason = None
        club.reviewed_by = None
        club.reviewed_at = None
        for member in (
            await db.scalars(select(ClubMember).where(ClubMember.club_id == club.id))
        ).all():
            await db.delete(member)
        await db.flush()

    for e in body.executives:
        db.add(
            ClubMember(
                club_id=club.id,
                user_id=by_email[e.email].id,
                role="executive",
                title=e.title or None,
            )
        )
    if requester.email.lower() not in by_email:
        db.add(ClubMember(club_id=club.id, user_id=requester.id, role="executive", title=FOUNDER_TITLE))

    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "A club with that name already exists")
    await db.refresh(club)
    return club


async def list_approved_clubs(
    db: AsyncSession,
    q: str | None,
    category: str | None,
    viewer: User | None = None,
    following_only: bool = False,
) -> list[ClubSummaryOut]:
    """Directory cards. `viewer` fills `is_following`; `following_only`
    backs the directory's Following tab and GET /clubs/following."""
    # Correlated EXISTS rather than a second join, so the member/executive
    # counts below are not multiplied by an extra joined row.
    follows = (
        exists()
        .where(
            ClubMember.club_id == Club.id,
            ClubMember.user_id == viewer.id,
            ClubMember.role == "member",
        )
        .correlate(Club)
        if viewer is not None
        else None
    )
    query = (
        select(
            Club,
            func.count(ClubMember.user_id).label("member_count"),
            func.count(case((ClubMember.role == "executive", 1))).label("executive_count"),
        )
        .outerjoin(ClubMember, ClubMember.club_id == Club.id)
        .where(Club.status == "approved")
        .group_by(Club.id)
        .order_by(Club.name)
    )
    if q and q.strip():
        term = q.strip()
        query = query.where(
            or_(
                Club.name.icontains(term, autoescape=True),
                Club.description.icontains(term, autoescape=True),
            )
        )
    if category:
        query = query.where(Club.category == category)
    if following_only:
        if follows is None:
            return []
        query = query.where(follows)

    rows = (await db.execute(query)).all()
    # The viewer's own memberships, split by role: one query for both the
    # "Following" flag and the "executive" flag on every card.
    followed: set[int] = set()
    runs: set[int] = set()
    if viewer is not None and rows:
        for club_id, role in (
            await db.execute(
                select(ClubMember.club_id, ClubMember.role).where(ClubMember.user_id == viewer.id)
            )
        ).all():
            (runs if role == "executive" else followed).add(club_id)
    return [
        ClubSummaryOut(
            id=club.id,
            name=club.name,
            category=club.category,
            description=club.description,
            member_count=members,
            executive_count=execs,
            logo_url=club.logo_url,
            cover_url=club.cover_url,
            cover_color=club.cover_color,
            follower_count=members - execs,
            is_following=club.id in followed,
            is_executive=club.id in runs,
            created_at=club.created_at,
        )
        for club, members, execs in rows
    ]


async def to_request_out(db: AsyncSession, clubs: list[Club]) -> list[ClubRequestOut]:
    """Serialise clubs with requester + executives using two queries total."""
    if not clubs:
        return []
    club_ids = [c.id for c in clubs]
    # Requesters and reviewers come from one query on `users`, so adding the
    # reviewer to the response didn't add a database round trip.
    user_ids = {c.requested_by for c in clubs if c.requested_by} | {c.reviewed_by for c in clubs if c.reviewed_by}

    requesters = {
        u.id: u for u in (await db.scalars(select(User).where(User.id.in_(user_ids)))).all()
    }
    exec_rows = (
        await db.execute(
            select(ClubMember, User)
            .join(User, User.id == ClubMember.user_id)
            .where(ClubMember.club_id.in_(club_ids), ClubMember.role == "executive")
            .order_by(ClubMember.joined_on, User.full_name)
        )
    ).all()
    execs: dict[int, list[ExecutiveOut]] = {}
    for member, user in exec_rows:
        execs.setdefault(member.club_id, []).append(
            ExecutiveOut(
                user_id=user.id, full_name=user.full_name, email=user.email, title=member.title
            )
        )

    out: list[ClubRequestOut] = []
    for c in clubs:
        r = requesters.get(c.requested_by)
        out.append(
            ClubRequestOut(
                id=c.id,
                name=c.name,
                category=c.category,
                description=c.description,
                status=c.status,
                rejection_reason=c.rejection_reason,
                # The requester's profile can be gone (FK is SET NULL).
                requested_by=UserRef(id=r.id, full_name=r.full_name, email=r.email) if r else None,
                executives=execs.get(c.id, []),
                created_at=c.created_at,
                # The reviewer's profile row can be gone (FK is SET NULL), so
                # fall back to None instead of failing the whole list.
                reviewed_by=(
                    UserRef(id=rev.id, full_name=rev.full_name, email=rev.email)
                    if (rev := requesters.get(c.reviewed_by)) is not None
                    else None
                ),
                reviewed_at=c.reviewed_at,
            )
        )
    return out


async def list_my_requests(db: AsyncSession, user: User) -> list[ClubRequestOut]:
    clubs = (
        await db.scalars(
            select(Club).where(Club.requested_by == user.id).order_by(Club.created_at.desc(), Club.id.desc())
        )
    ).all()
    return await to_request_out(db, list(clubs))


async def list_requests_by_status(db: AsyncSession, review_status: str) -> list[ClubRequestOut]:
    # Pending: oldest first (work the queue in order). Others: newest first.
    order = (
        (Club.created_at.asc(), Club.id.asc())
        if review_status == "pending"
        else (Club.created_at.desc(), Club.id.desc())
    )
    clubs = (await db.scalars(select(Club).where(Club.status == review_status).order_by(*order))).all()
    return await to_request_out(db, list(clubs))


# Ratification is a campus date, so use Saskatoon time, not the server's
# (inspection L3: a UTC server recorded evening approvals as the next day).
CAMPUS_TZ = ZoneInfo("America/Regina")


async def _decide_pending(db: AsyncSession, club_id: int, **values) -> Club:
    """Approve or reject in ONE conditional UPDATE (inspection M1).

    Reading the club, checking it's pending and then committing let two admins
    deciding at the same moment both pass the check, with the last commit
    winning. `WHERE status = 'pending'` makes the database pick exactly one;
    the other gets 404/409 from the follow-up read."""
    result = await db.execute(
        update(Club)
        .where(Club.id == club_id, Club.status == "pending")
        .values(**values, reviewed_at=datetime.now(timezone.utc))
        .execution_options(synchronize_session=False)
    )
    if result.rowcount == 0:
        club = await db.get(Club, club_id)
        if club is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Club request not found")
        raise HTTPException(status.HTTP_409_CONFLICT, f"This request was already {club.status}")
    await db.commit()
    return await db.get(Club, club_id, populate_existing=True)


async def approve_request(db: AsyncSession, admin: User, club_id: int) -> ClubRequestOut:
    club = await _decide_pending(
        db,
        club_id,
        status="approved",
        ratified_on=datetime.now(CAMPUS_TZ).date(),
        reviewed_by=admin.id,
        rejection_reason=None,
    )
    return (await to_request_out(db, [club]))[0]


async def reject_request(db: AsyncSession, admin: User, club_id: int, reason: str) -> ClubRequestOut:
    club = await _decide_pending(
        db,
        club_id,
        status="rejected",
        # A rejected club was never ratified, whatever an earlier state said.
        ratified_on=None,
        reviewed_by=admin.id,
        rejection_reason=reason,
    )
    return (await to_request_out(db, [club]))[0]

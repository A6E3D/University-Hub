"""Club page demo seed (seed/club_pages.py): creates the extra events once,
adds stock photos per event, and is safe to re-run. Owner: Muhammad Abeed Hassan."""

import os
import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite://")
os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")

from backend.models import Base, Club, Event, User, app_tables  # noqa: E402
from backend.models.club import ClubMedia  # noqa: E402
from backend.seed import club_pages  # noqa: E402

@pytest.mark.asyncio
async def test_seed_adds_events_and_stock_photos_and_is_idempotent():
    engine = create_async_engine("sqlite+aiosqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    async with engine.begin() as conn:
        await conn.run_sync(lambda sync: Base.metadata.create_all(sync, tables=app_tables()))
    maker = async_sessionmaker(engine, expire_on_commit=False)

    admin = User(id=uuid.uuid4(), email="admin@usask.ca", full_name="Admin", role="admin")
    async with maker() as db:
        db.add(admin)
        await db.flush()
        games = Club(name=club_pages.GAMES, description="d", category="Social", status="approved", requested_by=admin.id)
        pending = Club(name=club_pages.ART, description="d", category="Arts", status="pending", requested_by=admin.id)
        db.add_all([games, pending])
        await db.flush()
        start = datetime.now(UTC) + timedelta(hours=4)
        db.add(Event(club_id=games.id, organizer_id=admin.id, title="Board Game Night", description="d",
                     start_time=start, end_time=start + timedelta(hours=2), location_text="x",
                     status="published", cost=0, free_food=False))
        # A leftover row from the old drawn illustrations must be removed.
        db.add(ClubMedia(club_id=games.id, url="/demo/events/old.jpg", sort_order=0))
        await db.commit()

        for _ in range(2):  # second run must change nothing
            await club_pages.seed(db, admin)
            await db.commit()

        titles = set((await db.scalars(select(Event.title).where(Event.club_id == games.id))).all())
        assert titles == {"Board Game Night", "D&D One-Shot Night", "Escape Room Challenge"}
        # Pending clubs are skipped.
        assert await db.scalar(select(func.count()).select_from(Event).where(Event.club_id == pending.id)) == 0

        media = (await db.scalars(select(ClubMedia).where(ClubMedia.club_id == games.id))).all()
        assert not any(m.url.startswith("/demo/") for m in media)
        assert all(m.url.startswith("https://picsum.photos/seed/") for m in media)
        # Upcoming events (Board Game Night, D&D) get 1 card photo each; the past
        # Escape Room gets 4 to swipe through. Not doubled by the re-run.
        assert len(media) == 1 + 1 + club_pages.PHOTOS_PER_PAST_EVENT
        captions = [m.caption for m in media]
        assert None in captions and any(captions)  # some with, some without
        # One past and one upcoming new event, so the page shows both lists.
        escape = await db.scalar(select(Event).where(Event.title == "Escape Room Challenge"))
        assert escape.end_time.replace(tzinfo=UTC) < datetime.now(UTC)
    await engine.dispose()


def test_slug_matches_image_file_names():
    assert club_pages.slug("Repair Café") == "repair-cafe"
    assert club_pages.slug("D&D One-Shot Night") == "dandd-one-shot-night"
    assert club_pages.slug("Computer Science Students' Society") == "computer-science-students-society"


@pytest.mark.asyncio
async def test_seed_fills_empty_about_but_keeps_an_executives_text():
    engine = create_async_engine("sqlite+aiosqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    async with engine.begin() as conn:
        await conn.run_sync(lambda sync: Base.metadata.create_all(sync, tables=app_tables()))
    maker = async_sessionmaker(engine, expire_on_commit=False)
    admin = User(id=uuid.uuid4(), email="admin@usask.ca", full_name="Admin", role="admin")
    async with maker() as db:
        db.add(admin)
        await db.flush()
        empty = Club(name=club_pages.ART, description="d", category="Arts", status="approved", requested_by=admin.id)
        edited = Club(name=club_pages.CHESS, description="d", category="Social", status="approved",
                      requested_by=admin.id, about="Our own words.")
        db.add_all([empty, edited])
        await db.commit()
        await club_pages.seed(db, admin)
        await db.commit()
        assert empty.about == club_pages.CLUB_ABOUT[club_pages.ART]
        assert edited.about == "Our own words."
    await engine.dispose()


def test_about_texts_fit_the_api_limit():
    # api_types/club_portfolio.py caps About at 2000 characters.
    assert all(len(text) <= 2000 for text in club_pages.CLUB_ABOUT.values())



def test_descriptions_fit_the_card_limit():
    # api_types/club_portfolio.py caps the card description at 200 characters.
    assert all(len(text) <= 200 for text in club_pages.CLUB_DESCRIPTIONS.values())


@pytest.mark.asyncio
async def test_seed_replaces_only_the_original_one_liners():
    engine = create_async_engine("sqlite+aiosqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    async with engine.begin() as conn:
        await conn.run_sync(lambda sync: Base.metadata.create_all(sync, tables=app_tables()))
    maker = async_sessionmaker(engine, expire_on_commit=False)
    admin = User(id=uuid.uuid4(), email="admin@usask.ca", full_name="Admin", role="admin")
    async with maker() as db:
        db.add(admin)
        await db.flush()
        seeded = Club(name=club_pages.ART, description="Open studios, figure drawing and an end-of-term gallery show.",
                      category="Arts", status="approved", requested_by=admin.id)
        edited = Club(name=club_pages.CHESS, description="We wrote this ourselves.", category="Social",
                      status="approved", requested_by=admin.id)
        db.add_all([seeded, edited])
        await db.commit()
        await club_pages.seed(db, admin)
        await db.commit()
        assert seeded.description == club_pages.CLUB_DESCRIPTIONS[club_pages.ART]
        assert edited.description == "We wrote this ourselves."
    await engine.dispose()

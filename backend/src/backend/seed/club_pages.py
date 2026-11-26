"""Club page demo: extra events for every seeded club, each with photos.

Owner: Muhammad Abeed Hassan. Runs last (after `showcase`, which creates most
of the clubs). Idempotent: re-running re-times the events below and never
adds photos to an event that already has some.

Decisions (docs/club-page-decisions.md, "Demo data"):
- Photos are stock photos from picsum.photos (Abeed, 2026-11-25: "stick to
  stock images", replacing the earlier drawn illustrations). A fixed seed per
  photo returns the same picture every time, it's a plain https URL like a
  real upload, and it's the same source the event form uses for its auto
  poster. The pictures are random, NOT about the event: matching topics would
  need an image-search API, which is out of scope.
- Past events get several photos (so the viewer has something to swipe
  through), upcoming events one (it becomes the card picture). Some photos have
  captions and some don't, to show both cases in the viewer.
- Photos are gallery rows tagged to their event, not event posters: the club
  page shows an event's first tagged photo on its card, without touching
  Borhan's events data.
"""

import re
import unicodedata
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import Building, Club, Event, User
from backend.models.club import CLUB_MEDIA_LIMIT, ClubMedia
from backend.seed import clubs as seed_clubs
from backend.seed import showcase as seed_showcase

CSSS = "Computer Science Students' Society"
CHESS = "Huskies Chess Club"
CCC = "Campus Cultural Collective"
ULTIMATE = "Ultimate Frisbee Club"
PREMED = "Pre-Med Society"
GREEN = "Sustainability Club"
GAMES = "Board Game Society"
ART = "Art Club"
ROBOTS = ROBOTICS = "Robotics Team"

# "About us" for every seeded club (Abeed, 2026-11-25: the one-line
# descriptions were too short for the page). `description` stays the short
# directory-card blurb; this is the longer text on the club page. Only filled
# in when a club has no About yet, so an executive's own text is never
# overwritten by re-seeding. Written as the club would introduce itself.
CLUB_ABOUT = {
    CSSS: (
        "The Computer Science Students' Society (CSSS) is the home base for anyone at USask who likes "
        "building things with code - CS majors, minors, and the just-curious.\n\n"
        "Every term we run a kickoff hackathon, weekly study nights before midterms, resume reviews with "
        "alumni, and hands-on workshops on tools you won't always see in class, like Git, Docker and web "
        "frameworks. We also bring in speakers from Saskatoon tech companies so you can see where a CS "
        "degree actually leads.\n\n"
        "No experience needed. Come to one event, grab some pizza, and meet the people you'll be pair "
        "programming with for the next four years."
    ),
    CHESS: (
        "Huskies Chess Club is for everyone who loves the game, from people who just learned how the "
        "knight moves to players with a FIDE rating.\n\n"
        "We meet every week for casual games, run monthly blitz tournaments, and host beginner lessons "
        "where stronger players walk you through openings, tactics and endgames. Boards and clocks are "
        "provided - just bring yourself.\n\n"
        "Want to compete? We send teams to university tournaments across the Prairies, and every spring "
        "we challenge the profs to a simul."
    ),
    CCC: (
        "Campus Cultural Collective brings together students from every corner of the world to share the "
        "food, music, dance and traditions that make them who they are.\n\n"
        "Our year is full of celebrations: Diwali Night, Lunar New Year, Eid potlucks, an International Food "
        "Fair and cultural dance workshops, plus relaxed mixers where you can meet people from dozens of "
        "countries in one evening.\n\n"
        "Whether you're an international student looking for a taste of home or someone who wants to "
        "learn about cultures beyond your own, there's a seat at our table for you. Every event is free "
        "or close to it, and everyone is welcome."
    ),
    ULTIMATE: (
        "Ultimate Frisbee Club plays the fastest-growing sport on campus: no referees, all spirit, and a "
        "lot of running.\n\n"
        "In the fall we play pickup on the Bowl several times a week; when the snow arrives we move indoors "
        "to the PAC field house for a weekly league. We run throwing clinics for brand-new players and send "
        "competitive teams to tournaments in Saskatoon, Regina and beyond.\n\n"
        "Discs are provided and you don't need any experience. Show up in running shoes, learn the rules in "
        "five minutes, and you'll be playing by the end of the night."
    ),
    PREMED: (
        "Pre-Med Society supports students who are working toward medicine, dentistry, pharmacy, "
        "nursing and other health professions.\n\n"
        "We run MCAT strategy panels, study jams before midterms, Q&A sessions with current medical "
        "students, and hands-on skills nights like suturing and CPR certification. Members also get help "
        "finding shadowing and volunteer opportunities in Saskatoon.\n\n"
        "The path to health school is long, and it's easier with people who understand it. Join us to find "
        "your study group, your mentors and your future classmates."
    ),
    GREEN: (
        "Sustainability Club is a group of students who want USask to be a greener place - and who like "
        "getting their hands dirty to make it happen.\n\n"
        "We organise campus cleanups, tree planting days, thrift swaps and repair cafés where volunteers "
        "fix broken lamps, bikes and clothes for free. We also run zero-waste workshops and work with the "
        "university on recycling, composting and energy projects.\n\n"
        "Every small action counts. Come to one event, bring a friend, and help us show that a greener "
        "campus is possible."
    ),
    GAMES: (
        "Board Game Society has over 200 games on the shelf and a game night every Friday in Place Riel - "
        "from quick party games to six-hour strategy epics.\n\n"
        "Beyond game night we run Catan tournaments, D&D one-shot evenings for new players, escape room "
        "challenges and trivia nights. Our members are always happy to teach a new game, so you never need "
        "to know the rules before you sit down.\n\n"
        "It's the easiest way to meet people on campus: pull up a chair, roll some dice, and stay for one "
        "more round."
    ),
    ART: (
        "Art Club is a creative space for students of every program and skill level - you don't need to be "
        "an art major to join.\n\n"
        "We host open studio sessions with shared supplies, weekly figure drawing, pottery nights, and "
        "big group projects like campus murals. At the end of each term our members show their work in a "
        "gallery show open to the whole university.\n\n"
        "Paint, sketch, sculpt or just come to relax after class. Bring your ideas, and we'll bring the "
        "brushes."
    ),
    ROBOTICS: (
        "Robotics Team designs, builds and competes with robots - and we teach everything you need along "
        "the way.\n\n"
        "Our weekly build nights cover mechanical design, electronics and programming. We run beginner "
        "workshops like Arduino 101, race drones, host battlebot watch parties, and show off our "
        "competition robots at an end-of-term showcase.\n\n"
        "No experience needed - just curiosity. Engineers, computer scientists and anyone who likes taking "
        "things apart are all welcome on the team."
    ),
    "Student Wellness Club": (
        "Student Wellness Club helps students look after their mental and physical health while juggling "
        "classes, work and everything in between.\n\n"
        "We host study-break events, guided relaxation and yoga sessions, walking groups, and workshops on "
        "sleep, stress and time management. We also share the campus supports that are available to every "
        "student, so nobody has to figure it out alone.\n\n"
        "University is a lot. Come take a breather with us - no sign-up needed."
    ),
}


# Short directory-card descriptions (Abeed, 2026-11-25: "write club
# descriptions"). Max 200 characters (the API's limit for `description`).
# They replace only the original seeded one-liners below (or the placeholder
# "Take care of students"), so a description an executive edited is kept.
CLUB_DESCRIPTIONS = {
    CSSS: "Hackathons, tech talks, resume reviews and study nights for anyone who likes building things with code. Free pizza at most events.",
    CHESS: "Weekly casual games, monthly blitz tournaments and beginner lessons. Boards and clocks provided - every skill level welcome.",
    CCC: "Diwali Night, Lunar New Year, food fairs and dance workshops. Celebrate the cultures of campus and meet people from all over the world.",
    ULTIMATE: "Pickup on the Bowl all fall, an indoor league all winter, and clinics for brand-new players. Discs provided, no experience needed.",
    PREMED: "MCAT prep, med student Q&As, suturing and CPR nights, and study jams for future doctors, dentists, pharmacists and nurses.",
    GREEN: "Campus cleanups, tree planting, thrift swaps and repair cafés. Help make USask greener, one event at a time.",
    GAMES: "200+ games and a game night every Friday in Place Riel, plus Catan tournaments and D&D one-shots. We'll teach you the rules.",
    ART: "Open studios, figure drawing, pottery nights and campus murals, ending with a gallery show each term. Every skill level welcome.",
    ROBOTICS: "Build competition robots, race drones and learn Arduino at weekly build nights. No experience needed - just curiosity.",
    "Student Wellness Club": "Study-break events, yoga, walking groups and workshops on sleep and stress. A place to slow down and look after yourself.",
}
# The descriptions the seed (or a placeholder request) originally wrote. Only
# these are swapped for the new text above.
OLD_DESCRIPTIONS = {d for _, _, d in seed_clubs.CLUBS} | {d for _, _, d, _ in seed_showcase.CLUBS} | {
    "Take care of students"
}

# New events. (club, title, building, room, starts in hours from now,
# duration in hours, cost, free food). Negative start = already happened, so
# every club has both upcoming and past events on its page.
NEW_EVENTS = [
    (CSSS, "Pizza & Pair Programming", "Thorvaldson Building", "Room 159", 30, 3, "0", True),
    (CSSS, "Tech Career Panel", "Edwards School of Business", "Room 18", 100, 2, "0", False),
    (CSSS, "Game Jam Showcase", "Thorvaldson Building", "Atrium", -72, 3, "0", True),
    (CHESS, "Simul vs. the Profs", "Arts Building", "Room 143", 60, 3, "0", False),
    (CHESS, "Puzzle Rush Night", "Place Riel", "Upper level lounge", -50, 2, "0", False),
    (CCC, "Lunar New Year Celebration", "Place Riel", "Main atrium", 200, 4, "0", True),
    (CCC, "Cultural Dance Workshop", "Physical Activity Complex", "Dance studio", -96, 2, "5", False),
    (ULTIMATE, "Learn to Throw Clinic", "Physical Activity Complex", "Field by the north doors", 80, 2, "0", False),
    (ULTIMATE, "Glow Ultimate Night", "Physical Activity Complex", "Field house", -120, 3, "5", True),
    (PREMED, "Med School Q&A Panel", "Health Sciences Building", "Room E1130", 150, 2, "0", True),
    (PREMED, "CPR Certification Day", "Health Sciences Building", "Clinical skills lab", -60, 4, "20", False),
    (GREEN, "Tree Planting Day", "Murray Library", "Meet at the south steps", 180, 3, "0", True),
    (GREEN, "Zero-Waste Workshop", "Education Building", "Room 1004", -80, 2, "0", False),
    (GAMES, "D&D One-Shot Night", "Place Riel", "Upper level lounge", 96, 4, "0", True),
    (GAMES, "Escape Room Challenge", "College of Law", "Room 150", -110, 3, "5", False),
    (ART, "Mural Painting Day", "Arts Building", "Main hallway", 130, 4, "0", False),
    (ART, "Pottery Night", "Arts Building", "Room 207", -90, 3, "10", False),
    (ROBOTS, "Drone Racing Night", "Engineering Building", "Atrium", 110, 3, "0", True),
    (ROBOTS, "Battlebots Watch Party", "Engineering Building", "Room 1B71", -70, 3, "0", True),
]

# Events that already exist (seed/events.py, seed/showcase.py) and have a picture.
EXISTING_EVENTS = [
    (CSSS, "Fall Hackathon Kickoff"), (CSSS, "Resume Review Night"), (CSSS, "Intro to Git Workshop"),
    (CHESS, "Blitz Chess Tournament"), (CHESS, "Chess Lessons for Beginners"),
    (CCC, "Diwali Night"), (CCC, "International Food Fair"), (CCC, "Club Mixer"),
    (ULTIMATE, "Pickup Ultimate on the Bowl"), (ULTIMATE, "Indoor Ultimate League Signup"),
    (ULTIMATE, "Ultimate Hat Tournament"),
    (PREMED, "Midterm Study Jam"), (PREMED, "MCAT Strategy Panel"), (PREMED, "Suturing Skills Night"),
    (GREEN, "Repair Café"), (GREEN, "Campus Cleanup"), (GREEN, "Thrift Swap"),
    (GAMES, "Board Game Night"), (GAMES, "Catan Tournament"), (GAMES, "Law & Order Trivia"),
    (ART, "Art Club Open Studio"), (ART, "Figure Drawing"), (ART, "Term Gallery Show"),
    (ROBOTS, "Robot Build Night"), (ROBOTS, "Arduino 101 Workshop"), (ROBOTS, "Robotics Showcase"),
]


def slug(text: str) -> str:
    """Must match the image generator's slug, e.g. "Repair Café" -> "repair-cafe",
    "D&D One-Shot Night" -> "dandd-one-shot-night"."""
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", text.lower().replace("&", "and")).strip("-")


# Past events: enough photos to swipe through; upcoming: one card picture.
PHOTOS_PER_PAST_EVENT = 4
# Mixed on purpose: the viewer must look right with and without a caption.
CAPTIONS = ("Highlights from {title}", None, "Thanks to everyone who came out!", None)


def photo_url(club_name: str, title: str, n: int) -> str:
    """Stable stock photo: picsum returns the same image for the same seed."""
    return f"https://picsum.photos/seed/uhub-{slug(club_name)}-{slug(title)}-{n}/1200/900"


async def _seed_events(db: AsyncSession, admin: User, clubs: dict[str, Club]) -> int:
    buildings = {b.name: b for b in (await db.scalars(select(Building))).all()}
    now = datetime.now(UTC).replace(minute=0, second=0, microsecond=0)
    created = 0
    for club_name, title, building_name, room, starts_in, hours, cost, free_food in NEW_EVENTS:
        club = clubs.get(club_name)
        if club is None:
            continue
        start = now + timedelta(hours=starts_in)
        end = start + timedelta(hours=hours)
        event = await db.scalar(select(Event).where(Event.club_id == club.id, Event.title == title))
        if event is not None:
            # Re-time on every run (like seed/showcase.py) so upcoming events
            # stay upcoming and past ones stay past, whenever you re-seed.
            event.start_time, event.end_time, event.status = start, end, "published"
            continue
        building = buildings.get(building_name)
        db.add(
            Event(
                club_id=club.id,
                organizer_id=admin.id,
                title=title,
                description=f"{title} with the {club.name}. Everyone is welcome - bring a friend!",
                # No poster: the card picture comes from the tagged gallery photo.
                poster_url=None,
                start_time=start,
                end_time=end,
                cost=Decimal(cost),
                free_food=free_food,
                free_food_updated_at=now if free_food else None,
                location_text=room,
                building_id=building.id if building else None,
                latitude=building.latitude if building else None,
                longitude=building.longitude if building else None,
                status="published",
            )
        )
        created += 1
    await db.flush()
    return created


async def _seed_photos(db: AsyncSession, admin: User, clubs: dict[str, Club]) -> int:
    # Clean-up of the earlier drawn illustrations (served from /demo/... and
    # since removed from the frontend), so re-seeding swaps them for stock
    # photos instead of leaving broken images.
    await db.execute(delete(ClubMedia).where(ClubMedia.url.like("/demo/%")))
    await db.flush()

    now = datetime.now(UTC)
    added = 0
    pairs = EXISTING_EVENTS + [(club, title) for club, title, *_ in NEW_EVENTS]
    for club_name, title in pairs:
        club = clubs.get(club_name)
        if club is None:
            continue
        event = await db.scalar(select(Event).where(Event.club_id == club.id, Event.title == title))
        if event is None:
            continue
        # Never add to an event that already has photos: re-seeding can't
        # stack duplicates or mix with photos an executive uploaded.
        if await db.scalar(select(ClubMedia.id).where(ClubMedia.event_id == event.id).limit(1)):
            continue
        end = event.end_time if event.end_time.tzinfo else event.end_time.replace(tzinfo=UTC)
        how_many = PHOTOS_PER_PAST_EVENT if end <= now else 1
        for n in range(how_many):
            count, last = (
                await db.execute(
                    select(func.count(ClubMedia.id), func.max(ClubMedia.sort_order)).where(
                        ClubMedia.club_id == club.id
                    )
                )
            ).one()
            if count >= CLUB_MEDIA_LIMIT:
                break
            caption = CAPTIONS[n % len(CAPTIONS)] if how_many > 1 else None
            db.add(
                ClubMedia(
                    club_id=club.id,
                    url=photo_url(club_name, title, n),
                    caption=caption.format(title=title) if caption else None,
                    event_id=event.id,
                    sort_order=(last or 0) + 1 if count else 0,
                    created_by=admin.id,
                )
            )
            await db.flush()
            added += 1
    return added


async def _seed_about(clubs: dict[str, Club]) -> int:
    filled = 0
    for name, text in CLUB_ABOUT.items():
        club = clubs.get(name)
        # Only when empty: never overwrite what an executive wrote.
        if club is not None and not club.about:
            club.about = text
            filled += 1
    return filled


async def _seed_descriptions(clubs: dict[str, Club]) -> int:
    updated = 0
    for name, text in CLUB_DESCRIPTIONS.items():
        club = clubs.get(name)
        if club is not None and club.description.strip() in OLD_DESCRIPTIONS:
            club.description = text
            updated += 1
    return updated


async def seed(db: AsyncSession, admin: User | None) -> None:
    if admin is None:
        return
    clubs = {c.name: c for c in (await db.scalars(select(Club).where(Club.status == "approved"))).all()}
    abouts = await _seed_about(clubs)
    descriptions = await _seed_descriptions(clubs)
    created = await _seed_events(db, admin, clubs)
    added = await _seed_photos(db, admin, clubs)
    print(f"  club_pages: {created} new events, {added} stock photos, {abouts} About texts, {descriptions} descriptions")

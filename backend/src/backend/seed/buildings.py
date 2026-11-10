"""Owner: Borhan Uddin (see docs/team-plan.md §3.3).

Coordinates are the centre of each building's outline in OpenStreetMap
(Overpass API `out center`, fetched 2026-11-09), rounded to 5 decimals
(~1 m). The comment on each row is the OSM element it came from, so you can
check it at https://www.openstreetmap.org/<element>.

Changing a value here only fixes the `buildings` row on the next seed run.
Events copy their building's coordinates when created, so existing events
keep the old spot until they're synced separately.
"""

from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import Building, User

BUILDINGS = [
    # (name, code, latitude, longitude)
    ("Arts Building", "ARTS", 52.13239, -106.63779),  # OSM way/39160012 "Arts"
    ("Thorvaldson Building", "THORV", 52.13240, -106.63551),  # OSM relation/19658599 "Thorvaldson"
    # Was (52.1286, -106.6328), ~500 m off. The real building is NE of the
    # core on Campus Drive, beside the Agriculture Building.
    ("Engineering Building", "ENGR", 52.13234, -106.62922),  # OSM way/39159689 "Engineering"
    # The library is inside the Murray Building; OSM has no separate outline.
    ("Murray Library", "MURRAY", 52.13116, -106.63675),  # OSM way/39160219 "Murray Building"
    ("Place Riel", "RIEL", 52.13080, -106.63619),  # OSM relation/20254725 "Place Riel"
    ("Education Building", "EDUC", 52.13513, -106.63705),  # OSM way/39084240 "College of Education"
    ("Agriculture Building", "AGRIC", 52.13276, -106.63195),  # OSM way/1470076187 "Agriculture Building"
    ("Physics Building", "PHYS", 52.13151, -106.63310),  # OSM relation/19606909 "Physics"
    ("Health Sciences Building", "HLTH", 52.13103, -106.63919),  # OSM way/39084238 "Health Sciences"
    ("Geology Building", "GEOL", 52.13184, -106.63446),  # OSM way/39085583 "Geology"
    # The PAC is tagged with its full name in OSM.
    ("Physical Activity Complex", "PAC", 52.12994, -106.63110),  # OSM way/23329795 "Kinesiology Physical Activity Centre"
    ("College of Law", "LAW", 52.13283, -106.63901),  # OSM way/39159865 "Law"
    ("Edwards School of Business", "ESB", 52.13315, -106.63810),  # OSM way/39159869 "Edwards School of Business"
]


async def seed(db: AsyncSession, admin: User | None) -> None:
    for name, code, latitude, longitude in BUILDINGS:
        stmt = insert(Building).values(name=name, code=code, latitude=latitude, longitude=longitude)
        await db.execute(
            stmt.on_conflict_do_update(
                index_elements=[Building.name],
                set_={"code": code, "latitude": latitude, "longitude": longitude},
            )
        )

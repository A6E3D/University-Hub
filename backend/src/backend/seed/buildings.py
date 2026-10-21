"""Owner: Borhan Uddin (see docs/team-plan.md §3.3).

Coordinates are approximate - verify against the OpenStreetMap map (B5).
"""

from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import Building, User

BUILDINGS = [
    # (name, code, latitude, longitude)
    ("Arts Building", "ARTS", 52.1303, -106.6339),
    ("Thorvaldson Building", "THORV", 52.1316, -106.6355),
    ("Engineering Building", "ENGR", 52.1286, -106.6328),
    ("Murray Library", "MURRAY", 52.1316, -106.6318),
    ("Place Riel", "RIEL", 52.1302, -106.6302),
    ("Education Building", "EDUC", 52.1293, -106.6318),
    ("Agriculture Building", "AGRIC", 52.1334, -106.6378),
    ("Physics Building", "PHYS", 52.1311, -106.6343),
    ("Health Sciences Building", "HLTH", 52.1292, -106.6384),
    ("Geology Building", "GEOL", 52.1325, -106.6355),
    ("Physical Activity Complex", "PAC", 52.1325, -106.6280),
    ("College of Law", "LAW", 52.1336, -106.6327),
    ("Edwards School of Business", "ESB", 52.1338, -106.6302),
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

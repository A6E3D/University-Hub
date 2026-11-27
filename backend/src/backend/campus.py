"""The campus bounding box, shared by every backend check (inspection L6).

Owner: Mir Shabab Hasnat (shared, see docs/team-plan.md §3.3). Must match the
frontend's CAMPUS_BOUNDS in frontend/src/lib/campus.ts, which bounds the map.
Before this module the same numbers were copied into the pin, event, incident
and signal code, so changing one could make them disagree about what's on campus.
"""

CAMPUS_LAT = 52.1324
CAMPUS_LNG = -106.634
# Half the box's side, in degrees, around the centre above.
CAMPUS_PAD = 0.02


def lat_on_campus(lat: float) -> bool:
    return abs(lat - CAMPUS_LAT) <= CAMPUS_PAD


def lng_on_campus(lng: float) -> bool:
    return abs(lng - CAMPUS_LNG) <= CAMPUS_PAD


def on_campus(lat: float, lng: float) -> bool:
    return lat_on_campus(lat) and lng_on_campus(lng)

"""Refresh the checked-in, vetted OpenStreetMap building footprint data."""

import json
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

BUILDING_WAYS = {
    "ARTS": (39160012, "Arts"),
    "ENGR": (39159689, "Engineering"),
    "MURRAY": (39160219, "Murray Building"),
    "EDUC": (39084240, "College of Education"),
    "AGRIC": (1470076187, "Agriculture Building"),
    "HLTH": (39084238, "Health Sciences"),
    "GEOL": (39085583, "Geology"),
    "PAC": (23329795, "Kinesiology Physical Activity Centre"),
    "LAW": (39159865, "Law"),
    "ESB": (39159869, "Edwards School of Business"),
}
OUTPUT = (
    Path(__file__).resolve().parents[2]
    / "frontend"
    / "src"
    / "features"
    / "dashboard"
    / "building-footprints.geojson"
)


def main() -> None:
    ids = ",".join(str(way_id) for way_id, _ in BUILDING_WAYS.values())
    query = f"[out:json][timeout:60];way(id:{ids});out tags geom;"
    request = Request(
        "https://overpass-api.de/api/interpreter",
        data=urlencode({"data": query}).encode(),
        headers={
            "User-Agent": "UniversityHubFootprintSeeder/1.0 (open-source student project)",
            "Referer": "https://www.usask.ca/",
        },
    )
    with urlopen(request, timeout=90) as response:
        result = json.load(response)

    elements = {element["id"]: element for element in result.get("elements", [])}
    features = []
    for code, (way_id, expected_name) in BUILDING_WAYS.items():
        element = elements.get(way_id)
        if element is None:
            raise RuntimeError(f"OpenStreetMap way {way_id} for {code} was not returned.")
        name = element.get("tags", {}).get("name")
        if name != expected_name:
            raise RuntimeError(f"OSM way {way_id} changed name: expected {expected_name!r}, got {name!r}.")

        ring = [[node["lon"], node["lat"]] for node in element.get("geometry", [])]
        if len(ring) < 4:
            raise RuntimeError(f"OSM way {way_id} has too few nodes to form a footprint.")
        if ring[0] != ring[-1]:
            raise RuntimeError(f"OSM way {way_id} is not a closed building outline.")

        features.append(
            {
                "type": "Feature",
                "properties": {"building_code": code, "osm_way_id": way_id, "name": name},
                "geometry": {"type": "Polygon", "coordinates": [ring]},
            }
        )

    data = {
        "type": "FeatureCollection",
        "attribution": "© OpenStreetMap contributors",
        "license": "ODbL-1.0",
        "features": features,
    }
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(features)} building footprints to {OUTPUT}.")


if __name__ == "__main__":
    main()

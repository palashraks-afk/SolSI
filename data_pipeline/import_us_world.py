"""Partition the team's archived OSM world-map records by Census jurisdiction."""

import argparse
from collections import Counter, defaultdict
from datetime import date
import hashlib
import json
from pathlib import Path

from catalog_io import compact_write
from normalize_aeds import SOURCES, valid_coordinate


CONFIG = Path(__file__).with_name("us_states.json")


def contains_ring(lat, lon, ring):
    inside = False
    a = ring[-1]
    for b in ring:
        if (a[1] > lat) != (b[1] > lat) and lon < (b[0] - a[0]) * (lat - a[1]) / (b[1] - a[1]) + a[0]:
            inside = not inside
        a = b
    return inside


def jurisdiction_index(features):
    polygons = []
    for feature in features:
        geometry = feature["geometry"]
        shapes = geometry["coordinates"] if geometry["type"] == "MultiPolygon" else [geometry["coordinates"]]
        for outer, *holes in shapes:
            lon, lat = zip(*outer)
            bounds = min(lat), min(lon), max(lat), max(lon)
            polygons.append((feature["properties"]["STUSAB"], bounds, outer, holes))
    return polygons


def locate(index, lat, lon):
    for jurisdiction, (south, west, north, east), outer, holes in index:
        if south <= lat <= north and west <= lon <= east and contains_ring(lat, lon, outer):
            if not any(contains_ring(lat, lon, hole) for hole in holes):
                return jurisdiction
    return None


def normalized_row(key):
    kind, lat, lon, name, hours, description = key
    dataset_id = hashlib.sha256(json.dumps(key).encode()).hexdigest()[:24]
    return {
        "id": f"archive/{dataset_id}", "kind": kind, "lat": lat, "lon": lon,
        "name": name, "where": description, "hours": hours, "access": "",
        "coordinate_kind": "archived_point",
    }


def import_tiles(root, index):
    states = defaultdict(dict)
    for category in ("us", "aed"):
        for file in sorted((root / category).glob("*.json")):
            lat0, lon0 = (int(part) for part in file.stem.split("_"))
            candidates = [entry for entry in index if (
                entry[1][0] <= lat0 + 1 and entry[1][2] >= lat0 and entry[1][1] <= lon0 + 1 and entry[1][3] >= lon0
            )]
            if not candidates:
                continue
            for row in json.loads(file.read_text(encoding="utf-8")):
                if category == "aed":
                    lat, lon, hours, _, description = row
                    kind, name = "aed", ""
                else:
                    kind, lat, lon, name, hours = row
                    description = ""
                if not (valid_coordinate(lat, 90) and valid_coordinate(lon, 180)):
                    continue
                state = locate(candidates, lat, lon)
                if not state:
                    continue
                key = (kind, lat, lon, name, hours, description)
                states[state][key] = normalized_row(key)
    return states


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source_tiles", type=Path)
    parser.add_argument("census_states", type=Path)
    parser.add_argument("--origin-commit", required=True)
    parser.add_argument("--extra-items", type=Path, help="An earlier OSM equipment extract with the same reuse license")
    parser.add_argument("--snapshot-date", type=date.fromisoformat, required=True)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    features = json.loads(args.census_states.read_text(encoding="utf-8"))["features"]
    index = jurisdiction_index(features)
    states = import_tiles(args.source_tiles, index)
    if args.extra_items:
        for row in json.loads(args.extra_items.read_text(encoding="utf-8")):
            if row["kind"] != "naloxone":
                continue
            lat, lon = row["lat"], row["lon"]
            state = locate(index, lat, lon)
            if state:
                key = (row["kind"], lat, lon, row["name"], row["hours"], "")
                states[state][key] = normalized_row(key)
    config = json.loads(CONFIG.read_text(encoding="utf-8"))
    args.output.mkdir(parents=True, exist_ok=True)
    for state, (name, lat, lon) in config.items():
        records = sorted(states[state].values(), key=lambda row: (row["kind"], row["id"]))
        compact_write(args.output / f"us-{state.lower()}.json", {
            "schema_version": 1, "jurisdiction": state, "title": name, "center": [lat, lon], "bounds": None,
            "source": {
                "id": "osm", **SOURCES["osm"], "fetched_on": args.snapshot_date.isoformat(),
                "extract_url": f"https://github.com/Spondasas/presidential-si-challenge/tree/{args.origin_commit}/site/data/world",
                "note": "Team OSM equipment extracts assigned by Census boundaries. Access tags and original OSM IDs were unavailable in these extracts.",
            },
            "counts": dict(Counter(row["kind"] for row in records)),
            "records": records,
        })
    print({state: len(states[state]) for state in config}, flush=True)


if __name__ == "__main__":
    main()

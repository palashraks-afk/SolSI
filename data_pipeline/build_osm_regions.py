"""Build dated, region-scoped resource snapshots from public OpenStreetMap extracts."""

import argparse
from collections import Counter
from datetime import date
import hashlib
import json
from pathlib import Path

import osmium

from catalog_io import compact_write
from normalize_aeds import SOURCES


TAGS = {
    ("emergency", "defibrillator"): "aed",
    ("emergency", "bleed_control_kit"): "bleed",
    ("emergency", "naloxone"): "naloxone",
    ("emergency", "first_aid_kit"): "firstaid",
    ("emergency", "fire_extinguisher"): "extinguisher",
    ("emergency", "life_ring"): "lifering",
    ("emergency", "phone"): "phone",
    ("emergency", "emergency_ward_entrance"): "er",
    ("amenity", "pharmacy"): "pharmacy",
}
SOCAL = "https://download.geofabrik.de/north-america/us/california/socal.html"
CONFIG = Path(__file__).with_name("regions.json")


def classify(tags):
    found = {kind for (key, value), kind in TAGS.items() if tags.get(key) == value}
    if "naloxone" in tags.get("vending", "").split(";") and tags.get("amenity") == "vending_machine":
        found.add("naloxone")
    return sorted(found)


def snapshot_url(extract):
    return SOCAL if extract == "SoCal" else f"https://download.bbbike.org/osm/bbbike/{extract}/"


def read_header(file):
    with osmium.io.Reader(str(file)) as reader:
        header = reader.header()
        box = header.box()
        bounds = [box.bottom_left.lat, box.bottom_left.lon, box.top_right.lat, box.top_right.lon] if box.valid() else None
        return header.get("osmosis_replication_timestamp") or None, bounds


def positions(entity):
    if entity.is_node():
        loc = entity.location
        if loc.valid():
            return (loc.lat, loc.lon, "mapped_point")
    if entity.is_way():
        nodes = [node.location for node in entity.nodes]
        if nodes and all(loc.valid() for loc in nodes):
            lats = [loc.lat for loc in nodes]
            lons = [loc.lon for loc in nodes]
            return ((min(lats) + max(lats)) / 2, (min(lons) + max(lons)) / 2, "feature_center")
    return None


def build(file, spec, fetched_on, extract_url=None):
    title, extract, center, *clip = spec
    timestamp, extract_bounds = read_header(file)
    bounds = clip[0] if clip else extract_bounds
    records = []
    missing_coordinates = 0
    source = {
        "id": "osm",
        **SOURCES["osm"],
        "extract_url": extract_url or snapshot_url(extract),
        "fetched_on": fetched_on,
        "extract_timestamp": timestamp,
        "extract_sha256": file_digest(file),
    }
    keys = (*TAGS, ("amenity", "vending_machine"))
    features = osmium.FileProcessor(str(file), osmium.osm.NODE | osmium.osm.WAY)
    features.with_locations().with_filter(osmium.filter.TagFilter(*keys))
    for feature in features:
        tags = feature.tags
        kinds = classify(tags)
        if not kinds:
            continue
        point = positions(feature)
        if point is None:
            missing_coordinates += 1
            continue
        lat, lon, coordinate_kind = point
        if bounds and not (bounds[0] <= lat <= bounds[2] and bounds[1] <= lon <= bounds[3]):
            continue
        prefix = "node" if feature.is_node() else "way"
        for kind in kinds:
            description = tags.get("defibrillator:location", "") if kind == "aed" else ""
            records.append({
                "id": f"{prefix}/{feature.id}",
                "kind": kind,
                "lat": round(lat, 6),
                "lon": round(lon, 6),
                "name": tags.get("name", "").strip()[:120],
                "where": description.strip()[:180],
                "hours": tags.get("opening_hours", "").strip()[:120],
                "access": tags.get("access", "").strip()[:40],
                "coordinate_kind": coordinate_kind,
            })
    records.sort(key=lambda row: (row["kind"], row["id"]))
    return {
        "schema_version": 1,
        "title": title,
        "center": center,
        "bounds": bounds,
        "source": source,
        "counts": dict(sorted(Counter(row["kind"] for row in records).items())),
        "missing_coordinates_in_extract": missing_coordinates,
        "records": records,
    }


def file_digest(file):
    with file.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def main():
    config = json.loads(CONFIG.read_text(encoding="utf-8"))
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("extract_dir", type=Path)
    parser.add_argument("region", choices=config)
    parser.add_argument("--fetched-on", required=True, type=date.fromisoformat)
    parser.add_argument("--output", type=Path, default=Path("site/data/regions"))
    args = parser.parse_args()
    file = args.extract_dir / f"{config[args.region][1]}.osm.pbf"
    snapshot = build(file, config[args.region], args.fetched_on.isoformat())
    args.output.mkdir(parents=True, exist_ok=True)
    compact_write(args.output / f"{args.region}.json", snapshot)
    print(args.region, sum(snapshot["counts"].values()), snapshot["counts"], flush=True)


if __name__ == "__main__":
    main()

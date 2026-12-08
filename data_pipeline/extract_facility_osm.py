"""Extract mapped facility points and reported hours from dated OSM PBF files."""

import argparse
from collections import defaultdict
import json
from pathlib import Path

import osmium

from build_osm_regions import positions, read_header
from catalog_io import compact_write
from import_us_world import jurisdiction_index, locate


CATEGORIES = {
    ("amenity", "school"): "school",
    ("amenity", "college"): "college",
    ("amenity", "university"): "college",
    ("amenity", "library"): "library",
    ("amenity", "community_centre"): "community",
    ("amenity", "townhall"): "town_hall",
    ("amenity", "hospital"): "hospital",
    ("amenity", "clinic"): "clinic",
    ("amenity", "doctors"): "clinic",
    ("amenity", "pharmacy"): "pharmacy",
    ("amenity", "fire_station"): "station",
    ("amenity", "police"): "police",
    ("amenity", "casino"): "casino",
    ("amenity", "bus_station"): "transit",
    ("railway", "station"): "transit",
    ("leisure", "fitness_centre"): "gym",
    ("leisure", "sports_centre"): "sports",
    ("leisure", "stadium"): "sports",
    ("leisure", "swimming_pool"): "pool",
    ("leisure", "water_park"): "pool",
    ("leisure", "marina"): "marina",
    ("emergency", "lifeguard_base"): "lifeguard",
    ("emergency", "lifeguard_tower"): "lifeguard",
    ("emergency", "lifeguard_platform"): "lifeguard",
    ("natural", "beach"): "beach",
    ("tourism", "camp_site"): "campground",
    ("highway", "rest_area"): "rest_area",
    ("aeroway", "terminal"): "airport",
}
EXCLUDED = {"private", "no", "staff", "permit"}
RESTRICTED_SMALL_TYPES = {"pool", "beach", "gym", "marina"}


def kinds(tags):
    matched = {value for (key, tag), value in CATEGORIES.items() if tags.get(key) == tag}
    access = (tags.get("access") or "").lower()
    if access in EXCLUDED:
        return []
    if not tags.get("name") and access not in {"yes", "public", "permissive", "customers"}:
        matched -= RESTRICTED_SMALL_TYPES
    return sorted(matched)


def extract(pbf, state_index):
    replication, bounds = read_header(pbf)
    if not replication or not bounds:
        raise ValueError("Missing source date or bounds")
    polygons = [
        entry for entry in state_index
        if entry[1][0] <= bounds[2] and entry[1][2] >= bounds[0]
        and entry[1][1] <= bounds[3] and entry[1][3] >= bounds[1]
    ]
    processor = osmium.FileProcessor(str(pbf), osmium.osm.NODE | osmium.osm.WAY)
    processor.with_locations().with_filter(osmium.filter.TagFilter(*CATEGORIES))
    grouped = defaultdict(list)
    for item in processor:
        selected = kinds(item.tags)
        if not selected:
            continue
        where = positions(item)
        if where is None:
            continue
        lat, lon, _ = where
        jurisdiction = locate(polygons, lat, lon)
        if not jurisdiction:
            continue
        name = item.tags.get("name", "").strip()[:110]
        hours = item.tags.get("opening_hours", "").strip()[:140]
        if not name and not hours and "lifeguard" not in selected:
            continue
        ident = f"{'node' if item.is_node() else 'way'}/{item.id}"
        for kind in selected:
            grouped[jurisdiction].append([kind, round(lat, 5), round(lon, 5), name, hours, ident])
    return {
        "snapshot": replication,
        "extract": pbf.name.removesuffix(".osm.pbf"),
        "states": {state: sorted(rows) for state, rows in sorted(grouped.items())},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    states = json.loads(Path("site/data/us-states.json").read_text(encoding="utf-8"))["features"]
    result = extract(args.pbf, jurisdiction_index(states))
    compact_write(args.output, result)
    print(args.pbf.name, sum(len(rows) for rows in result["states"].values()), flush=True)


if __name__ == "__main__":
    main()

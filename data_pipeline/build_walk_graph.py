"""Build compact pedestrian graph pilots from the same OpenStreetMap extracts."""

import argparse
from datetime import date
from pathlib import Path

import osmium

from build_osm_regions import read_header, snapshot_url
from catalog_io import compact_write
from distance import metres
from normalize_aeds import SOURCES


PILOTS = {
    "redlands": ("SoCal", [34.035, -117.211, 34.079, -117.154]),
    "dc": ("WashingtonDC", [38.893, -77.051, 38.915, -77.017]),
}
PUBLIC_FOOT = {"yes", "designated", "permissive"}
RESTRICTED = {"no", "private", "customers", "destination", "permit", "delivery", "agricultural", "forestry"}
WALKABLE = {
    "footway", "path", "pedestrian", "steps", "living_street", "residential", "unclassified",
    "tertiary", "tertiary_link", "secondary", "secondary_link", "primary", "primary_link", "service",
}
BLOCKING_BARRIERS = {
    "gate", "lift_gate", "swing_gate", "sliding_gate", "chain", "fence", "wall", "turnstile", "stile",
    "kissing_gate", "sally_port", "jersey_barrier", "block",
}


def walkable(tags):
    road = tags.get("highway")
    foot = tags.get("foot")
    if road not in WALKABLE and not (road in {"cycleway", "track", "bridleway"} and foot in PUBLIC_FOOT):
        return False
    if foot in RESTRICTED or tags.get("locked") == "yes" or "foot:conditional" in tags or "access:conditional" in tags:
        return False
    if tags.get("access") in RESTRICTED and foot not in PUBLIC_FOOT:
        return False
    return tags.get("indoor") != "yes" and tags.get("covered") != "arcade"


def blocked(tags):
    foot = tags.get("foot")
    return (
        foot in RESTRICTED
        or tags.get("locked") == "yes"
        or "foot:conditional" in tags
        or "access:conditional" in tags
        or (foot not in PUBLIC_FOOT and (tags.get("barrier") in BLOCKING_BARRIERS or tags.get("access") in RESTRICTED))
    )


def build(file, extract, bounds, fetched_on):
    south, west, north, east = bounds
    nodes, edges, blocked_nodes = {}, {}, set()
    features = osmium.FileProcessor(str(file), osmium.osm.NODE | osmium.osm.WAY)
    features.with_locations().with_filter(osmium.filter.KeyFilter("highway", "barrier", "access", "foot", "locked", "access:conditional", "foot:conditional"))
    for feature in features:
        if feature.is_node():
            loc = feature.location
            if loc.valid() and south <= loc.lat <= north and west <= loc.lon <= east and blocked(feature.tags):
                blocked_nodes.add(feature.id)
            continue
        if not walkable(feature.tags):
            continue
        direction = feature.tags.get("oneway:foot")
        previous = None
        for ref in feature.nodes:
            loc = ref.location
            if not (loc.valid() and south <= loc.lat <= north and west <= loc.lon <= east) or ref.ref in blocked_nodes:
                previous = None
                continue
            point = (loc.lat, loc.lon)
            if previous is not None and previous[0] != ref.ref:
                start, start_point = previous
                nodes[start], nodes[ref.ref] = start_point, point
                length = max(1, round(metres(start_point, point)))
                if direction != "-1":
                    edges[start, ref.ref] = length
                if direction not in {"yes", "1", "true"}:
                    edges[ref.ref, start] = length
            previous = (ref.ref, point)
    if not edges:
        raise ValueError("Pilot graph has no pedestrian segments")
    order = {osm_id: index for index, osm_id in enumerate(sorted(nodes))}
    timestamp, _ = read_header(file)
    return {
        "schema_version": 1,
        "bounds": bounds,
        "source": {**SOURCES["osm"], "extract_url": snapshot_url(extract), "extract_timestamp": timestamp, "fetched_on": fetched_on},
        "nodes": [[round(v, 6) for v in nodes[key]] for key in order],
        "edges": [[order[a], order[b], m] for (a, b), m in sorted(edges.items())],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("extract_dir", type=Path)
    parser.add_argument("pilot", choices=PILOTS)
    parser.add_argument("--fetched-on", type=date.fromisoformat, required=True)
    parser.add_argument("--output", type=Path, default=Path("site/data"))
    args = parser.parse_args()
    extract, bounds = PILOTS[args.pilot]
    snapshot = build(args.extract_dir / f"{extract}.osm.pbf", extract, bounds, args.fetched_on.isoformat())
    compact_write(args.output / f"walk-{args.pilot}.json", snapshot)
    print(args.pilot, len(snapshot["nodes"]), len(snapshot["edges"]))


if __name__ == "__main__":
    main()

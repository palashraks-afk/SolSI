"""Build the bounded Southern California AED node snapshot."""

import argparse
from collections import Counter
from datetime import date, datetime
import hashlib
import json
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from catalog_io import compact_write
from import_us_world import jurisdiction_index, locate
from normalize_aeds import SOURCES, valid_coordinate


ENDPOINT = "https://overpass.openstreetmap.fr/api/interpreter"
BOUNDS = [32.5, -120.65, 35.82, -114.1]
BOX = ",".join(map(str, BOUNDS))
QUERY = f"[out:json][timeout:20]; node[emergency=defibrillator]({BOX}); out body;"
MAX_BYTES = 4 * 1024 * 1024


def download():
    req = Request(ENDPOINT + "?" + urlencode({"data": QUERY}), headers={
        "Accept": "application/json", "User-Agent": "FastestReach-release-audit/1.0",
    })
    with urlopen(req, timeout=45) as response:
        return response.read(MAX_BYTES + 1)


def normalize(raw, features, fetched_on):
    if len(raw) > MAX_BYTES:
        raise ValueError("Overpass response exceeded the byte limit")
    export = json.loads(raw)
    if export.get("remark") or not isinstance(export.get("elements"), list):
        raise ValueError("Incomplete Overpass response")
    timestamp = export["osm3s"]["timestamp_osm_base"]
    parsed = datetime.fromisoformat(timestamp)
    if parsed.tzinfo is None or parsed.date() > fetched_on:
        raise ValueError("Invalid extract timestamp")
    boundaries = [r for r in jurisdiction_index(features) if r[0] == "CA"]
    if not boundaries:
        raise ValueError("Missing California boundaries")
    rows = {}
    excluded = Counter()
    for feature in export["elements"]:
        tags = feature["tags"]
        element_id = feature["id"]
        if tags.get("emergency") != "defibrillator" or feature["type"] != "node" or type(element_id) is not int or element_id < 1:
            raise ValueError("Unexpected Overpass feature")
        lat, lon = feature.get("lat"), feature.get("lon")
        if not valid_coordinate(lat, 90) or not valid_coordinate(lon, 180):
            excluded["missing_coordinate"] += 1
            continue
        if (not BOUNDS[0] <= lat <= BOUNDS[2] or not BOUNDS[1] <= lon <= BOUNDS[3] or
                locate(boundaries, lat, lon) != "CA"):
            excluded["outside_scope"] += 1
            continue
        identity = f"node/{element_id}"
        row = {
            "id": identity, "kind": "aed", "lat": lat, "lon": lon,
            "coordinate_kind": "mapped_point",
            "name": tags.get("name", "")[:120],
            "where": tags.get("defibrillator:location", "")[:180],
            "hours": tags.get("opening_hours", ""),
            "access": tags.get("access", ""),
        }
        if identity in rows and rows[identity] != row:
            raise ValueError("Overpass returned conflicting features")
        rows[identity] = row
    records = sorted(rows.values(), key=lambda row: row["id"])
    if not records:
        raise ValueError("The declared Southern California query returned no valid rows")
    return {
        "schema_version": 1, "title": "Southern California OSM AED nodes", "jurisdiction": "CA",
        "center": [34.0522, -118.2437], "bounds": BOUNDS,
        "source": {
            "id": "osm", **SOURCES["osm"], "fetched_on": fetched_on.isoformat(), "extract_timestamp": timestamp,
            "extract_url": ENDPOINT + "?" + urlencode({"data": QUERY}),
            "extract_sha256": hashlib.sha256(raw).hexdigest(),
            "note": "Bounded Overpass AED node query clipped to California. Map points describe publisher locations, with access and entrances unverified.",
        },
        "coverage": {"source_rows": len(export["elements"]), "excluded": dict(excluded)},
        "counts": {"aed": len(records)},
        "records": records,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fetched-on", type=date.fromisoformat, required=True)
    io = parser.add_mutually_exclusive_group()
    io.add_argument("--raw", type=Path, help="Replay an archived Overpass response")
    io.add_argument("--save-raw", type=Path, help="Save a validated live response for replay")
    parser.add_argument("--output", type=Path, default=Path("site/data/regions/equipment-socal-osm.json"))
    args = parser.parse_args()
    try:
        if args.raw:
            with args.raw.open("rb") as stream:
                raw = stream.read(MAX_BYTES + 1)
        else:
            raw = download()
        boundaries = json.loads(Path("site/data/us-states.json").read_text())["features"]
        snapshot = normalize(raw, boundaries, args.fetched_on)
        if args.save_raw:
            args.save_raw.write_bytes(raw)
        compact_write(args.output, snapshot)
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.exit(1, f"Southern California import failed: {error}\n")
    print(snapshot["counts"])


if __name__ == "__main__":
    main()

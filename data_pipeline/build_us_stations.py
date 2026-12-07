"""Build a research directory of USGS fire, EMS and ambulance station points."""

import argparse
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date
import json
from pathlib import Path

from catalog_io import compact_write
from download_dcgis import download
from normalize_aeds import valid_coordinate


USGS = "https://carto.nationalmap.gov/arcgis/rest/services/structures/MapServer"
TERMS = "https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits"
CONFIG = Path(__file__).with_name("us_states.json")


def station_records(layer, category, where):
    pages = download(f"{USGS}/{layer}", "objectid", ("NAME", "ADDRESS", "CITY", "STATE", "ZIPCODE", "PERMANENT_IDENTIFIER"), where)
    for entry in pages["features"]:
        row = {key.lower(): value for key, value in entry["attributes"].items()}
        geometry = entry.get("geometry") or {}
        lat, lon = geometry.get("y"), geometry.get("x")
        if not (valid_coordinate(lat, 90) and valid_coordinate(lon, 180)):
            continue
        address = ", ".join(str(row[key]) for key in ("address", "city", "state", "zipcode") if row.get(key))
        yield row["state"], {
            "id": row["permanent_identifier"] or f'{layer}/{row["objectid"]}',
            "kind": "station",
            "lat": round(lat, 5),
            "lon": round(lon, 5),
            "name": (row["name"] or category).strip(),
            "where": f"{category} · {address}" if address else category,
            "hours": "",
            "access": "",
            "coordinate_kind": "facility_point",
        }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fetched-on", type=date.fromisoformat, required=True)
    parser.add_argument("--state", action="append", help="Update only the given postal jurisdiction codes")
    parser.add_argument("--output", type=Path, default=Path("site/data/regions"))
    args = parser.parse_args()
    states = json.loads(CONFIG.read_text(encoding="utf-8"))
    if args.state:
        if any(state not in states for state in args.state):
            parser.error("Unknown state or territory code")
        states = {state: states[state] for state in args.state}
    grouped = defaultdict(dict)
    args.output.mkdir(parents=True, exist_ok=True)
    where = f"STATE IN ({', '.join(repr(state) for state in states)})" if args.state else "1=1"
    with ThreadPoolExecutor(max_workers=2) as pool:
        feeds = [pool.submit(lambda layer, label: list(station_records(layer, label, where)), layer, label)
                 for layer, label in ((16, "Fire/EMS station"), (15, "Ambulance service"))]
        for result in feeds:
            for state, record in result.result():
                if state in states:
                    grouped[state].setdefault(record["id"], record)
    for state, (name, lat, lon) in states.items():
        records = sorted(grouped[state].values(), key=lambda row: row["id"])
        compact_write(args.output / f"station-{state.lower()}.json", {
            "schema_version": 1, "jurisdiction": state, "center": [lat, lon], "bounds": None,
            "title": f"{name} · fire and EMS facilities",
            "source": {
                "id": "usgs", "url": USGS, "license": "U.S. federal public data", "license_url": TERMS,
                "fetched_on": args.fetched_on.isoformat(), "attribution": "U.S. Geological Survey, The National Map",
                "note": "Facility records do not establish staffing or public access. Call 911 for emergency response.",
            },
            "counts": dict(Counter(row["kind"] for row in records)),
            "records": records,
        })
    print(sum(len(rows) for rows in grouped.values()), "station records", flush=True)


if __name__ == "__main__":
    main()

"""Build a nationwide facility directory, independently of equipment records."""

import argparse
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
import csv
from datetime import date
import io
import json
from pathlib import Path
import re
from unicodedata import normalize
from zipfile import ZipFile

from catalog_io import compact_write
from distance import metres
from download_dcgis import download
from import_us_world import jurisdiction_index, locate
from normalize_aeds import valid_coordinate


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "site" / "data"
USGS = "https://carto.nationalmap.gov/arcgis/rest/services/structures/MapServer"
NCES = "https://nces.ed.gov/programs/edge/Geographic/SchoolLocations"
USGS_TERMS = "https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits"
SOURCES = {
    "nces": {"name": "NCES EDGE · Public School Locations 2024–25", "url": NCES, "licenseUrl": "https://resources.data.gov/open-licenses/"},
    "ipeds": {"name": "NCES EDGE · Postsecondary School Locations 2025–26", "url": NCES, "licenseUrl": "https://resources.data.gov/open-licenses/"},
    "usgs": {"name": "USGS The National Map · Structures", "url": USGS, "licenseUrl": USGS_TERMS},
    "osm": {"name": "© OpenStreetMap contributors", "url": "https://www.openstreetmap.org/copyright", "licenseUrl": "https://www.openstreetmap.org/copyright"},
    "pa": {"name": "Pennsylvania Department of State and Health · registered pharmacies", "url": "https://data.pa.gov/d/ysdx-4vmi", "licenseUrl": "https://data.pa.gov/d/ysdx-4vmi"},
    "cms": {"name": "CMS emergency services · USGS and Census coordinates", "url": "https://data.cms.gov/provider-data/dataset/xubh-q36u", "licenseUrl": USGS_TERMS},
}
FEATURES = {4: "town_hall", 5: "courthouse", 6: "capitol", 18: "police", 25: "campground", 31: "visitor", 32: "ranger"}


def key_name(name):
    return " ".join(re.findall(r"[a-z\d]+", normalize("NFKD", name).encode("ascii", "ignore").decode().lower()))


def nces_rows(archive, public):
    with ZipFile(archive) as package:
        file, = [name for name in package.namelist() if name.upper().endswith(".TXT")]
        with package.open(file) as raw:
            for values in csv.reader(io.TextIOWrapper(raw, encoding="utf-8-sig", errors="replace"), delimiter="|"):
                expected = 23 if public else 21
                if len(values) != expected:
                    raise ValueError(f"Unexpected NCES row width {len(values)} in {file}")
                if public:
                    ident, _, name, _, _, _, state = values[:7]
                    lat, lon = values[12:14]
                else:
                    ident, name, _, _, state = values[:5]
                    lat, lon = values[10:12]
                try:
                    lat, lon = float(lat), float(lon)
                except ValueError:
                    continue
                if lat or lon:
                    source = "nces" if public else "ipeds"
                    yield state, ["public_school" if public else "college", round(lat, 5), round(lon, 5), name.strip(), "", source, ident]


def federal(layer, category, scratch):
    file = scratch / f"usgs-{layer}.json"
    if file.exists():
        rows = json.loads(file.read_text(encoding="utf-8"))
    else:
        features = download(f"{USGS}/{layer}", "objectid", ("NAME", "STATE", "PERMANENT_IDENTIFIER"))["features"]
        rows = []
        for feature in features:
            attrs = {key.lower(): item for key, item in feature["attributes"].items()}
            geometry = feature.get("geometry") or {}
            lat, lon = geometry.get("y"), geometry.get("x")
            name = (attrs["name"] or "").strip()
            if name and valid_coordinate(lat, 90) and valid_coordinate(lon, 180):
                rows.append([attrs.get("state"), [category, round(lat, 5), round(lon, 5), name, "", "usgs",
                                                 attrs["permanent_identifier"] or f'{layer}/{attrs["objectid"]}']])
        compact_write(file, rows)
    print("USGS", category, len(rows), flush=True)
    return rows


def osm_index(folder):
    by_state = defaultdict(dict)
    snapshots = {}
    for file in sorted(folder.glob("*.json")):
        data = json.loads(file.read_text(encoding="utf-8"))
        snapshots[data["extract"]] = data["snapshot"]
        for state, records in data["states"].items():
            for kind, lat, lon, name, hours, ident in records:
                lead = [kind, lat, lon, name, hours, "osm", ident]
                by_state[state].setdefault((kind, ident), lead)
    return by_state, snapshots


def attach_schedules(federal_rows, osm_rows):
    index = defaultdict(list)
    for key, row in osm_rows.items():
        group, _, _, name, hours, *rest = row
        if hours and name:
            index[group, key_name(name)].append((key, row))
    matched = set()
    for row in federal_rows:
        kind, lat, lon, name = row[:4]
        group = "school" if kind == "public_school" else kind
        candidates = [entry for entry in index[group, key_name(name)] if metres((lat, lon), (entry[1][1], entry[1][2])) <= 150]
        if len(candidates) == 1:
            ident, facts = candidates[0]
            row[4] = facts[4]
            row.append(facts[6])
            matched.add(ident)
    return matched


def pack(grouped, osm, states, output):
    results = []
    for code, (title, _, _) in states.items():
        public = grouped[code]
        points = osm[code]
        matched = attach_schedules(public, points)
        rows = [*public, *(row for key, row in points.items() if key not in matched)]
        unique = {(r[0], r[5], r[6]): r for r in rows}
        rows = sorted(unique.values(), key=lambda row: (row[0], row[3], row[5], row[6]))
        compact_write(output / f"{code.lower()}.json", {"schema_version": 1, "jurisdiction": code, "rows": rows})
        results.append({
            "code": code,
            "name": title,
            "counts": dict(sorted(Counter(row[0] for row in rows).items())),
            "withHours": sum(bool(row[4]) for row in rows),
        })
    return results


def existing(directory, state):
    for prefix, kind, source, resource in (("us", "pharmacy", "osm", "pharmacy"), ("hospital", "hospital", "cms", "hospital"),
                                           ("station", "station", "usgs", "station")):
        snapshot = json.loads((directory / f"{prefix}-{state.lower()}.json").read_text(encoding="utf-8"))
        for row in snapshot["records"]:
            if row["kind"] == resource:
                yield [kind, row["lat"], row["lon"], row["name"], row.get("hours", ""), source, f'{prefix}/{row["id"]}']


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("public_schools", type=Path)
    parser.add_argument("colleges", type=Path)
    parser.add_argument("--scratch", type=Path, required=True)
    parser.add_argument("--osm", type=Path, required=True)
    parser.add_argument("--pa-pharmacies", type=Path)
    parser.add_argument("--fetched-on", type=date.fromisoformat, required=True)
    args = parser.parse_args()
    states = json.loads((ROOT / "data_pipeline/us_states.json").read_text(encoding="utf-8"))
    geography = json.loads((DATA / "us-states.json").read_text(encoding="utf-8"))["features"]
    polygons = jurisdiction_index(geography)
    args.scratch.mkdir(parents=True, exist_ok=True)
    grouped = defaultdict(list)
    with ThreadPoolExecutor(max_workers=4) as pool:
        jobs = [pool.submit(federal, layer, kind, args.scratch) for layer, kind in FEATURES.items()]
        for state, row in [*nces_rows(args.public_schools, True), *nces_rows(args.colleges, False)]:
            if state in states:
                grouped[state].append(row)
        for job in jobs:
            for state, row in job.result():
                if state not in states:
                    state = locate(polygons, row[1], row[2])
                if state:
                    grouped[state].append(row)
    for state in states:
        grouped[state].extend(existing(DATA / "regions", state))
    if args.pa_pharmacies:
        grouped["PA"].extend(json.loads(args.pa_pharmacies.read_text(encoding="utf-8")))
    osm, dates = osm_index(args.osm)
    output = DATA / "facilities"
    output.mkdir(exist_ok=True)
    result = pack(grouped, osm, states, output)
    compact_write(DATA / "facility-index.json", {
        "schema_version": 1, "fetchedOn": args.fetched_on.isoformat(), "sources": SOURCES, "osmSnapshots": dates, "states": result,
    })
    print(sum(sum(entry["counts"].values()) for entry in result), "facility rows",
          sum(entry["withHours"] for entry in result), "with a reported facility schedule")


if __name__ == "__main__":
    main()

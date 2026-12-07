"""Import verified Medicare emergency service flags joined to USGS facility points."""

import argparse
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
import csv
from datetime import date
import io
import json
from pathlib import Path
import re
from urllib.request import Request, urlopen
from uuid import uuid4

from catalog_io import compact_write
from download_dcgis import download
from normalize_aeds import valid_coordinate


CMS_META = "https://data.cms.gov/provider-data/api/1/metastore/schemas/dataset/items/xubh-q36u"
CMS = "https://data.cms.gov/provider-data/dataset/xubh-q36u"
USGS = "https://carto.nationalmap.gov/arcgis/rest/services/structures/MapServer/14"
USGS_TERMS = "https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits"
CENSUS_GEOCODER = "https://geocoding.geo.census.gov/geocoder/locations/addressbatch"
STATES = Path(__file__).with_name("us_states.json")
ABBREVIATIONS = {
    "NORTH": "N", "SOUTH": "S", "WEST": "W", "EAST": "E", "NORTHEAST": "NE", "NORTHWEST": "NW",
    "SOUTHEAST": "SE", "SOUTHWEST": "SW", "STREET": "ST", "ROAD": "RD", "AVENUE": "AVE",
    "BOULEVARD": "BLVD", "DRIVE": "DR", "COURT": "CT", "CIRCLE": "CIR", "LANE": "LN",
    "PARKWAY": "PKWY", "HIGHWAY": "HWY", "PLACE": "PL", "TERRACE": "TER", "TRAIL": "TRL",
}


def address_key(address, state, postal):
    tokens = re.findall(r"[A-Z0-9]+", re.sub(r"\b([NSEW])\.([NSEW])\.?", r"\1\2", (address or "").upper()))
    if not tokens or not re.match(r"^\d{5}", postal or "") or not state:
        return None
    return state.upper(), postal[:5], " ".join(ABBREVIATIONS.get(word, word) for word in tokens)


def load_cms():
    with urlopen(CMS_META, timeout=45) as response:
        meta = json.load(response)
    url = meta["distribution"][0]["downloadURL"]
    with urlopen(url, timeout=60) as response, io.TextIOWrapper(response, encoding="utf-8-sig") as stream:
        rows = list(csv.DictReader(stream))
    if not rows or not {"Facility ID", "Emergency Services"} <= rows[0].keys():
        raise ValueError("Unrecognized CMS release")
    return meta["released"], rows


def lookup_usgs():
    points = defaultdict(set)
    records = download(USGS, "objectid", ("NAME", "ADDRESS", "STATE", "ZIPCODE"))
    for feature in records["features"]:
        values = {key.lower(): value for key, value in feature["attributes"].items()}
        key = address_key(values["address"], values["state"], values["zipcode"])
        geometry = feature.get("geometry") or {}
        lat, lon = geometry.get("y"), geometry.get("x")
        if key and valid_coordinate(lat, 90) and valid_coordinate(lon, 180):
            points[key].add((round(lat, 5), round(lon, 5)))
    return points


def geocode(batch):
    stream = io.StringIO()
    writer = csv.writer(stream)
    by_id = {row["Facility ID"]: row for row in batch}
    for key, row in by_id.items():
        writer.writerow([key, row["Address"], row["City/Town"], row["State"], row["ZIP Code"]])
    boundary = f"fastest-reach-{uuid4().hex}"
    data = (
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"addressFile\"; filename=\"hospitals.csv\"\r\n"
        f"Content-Type: text/csv\r\n\r\n{stream.getvalue()}\r\n"
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"benchmark\"\r\n\r\n"
        f"Public_AR_Current\r\n--{boundary}--\r\n"
    ).encode("utf-8")
    request = Request(CENSUS_GEOCODER, data, {"Content-Type": f"multipart/form-data; boundary={boundary}"})
    with urlopen(request, timeout=240) as response, io.TextIOWrapper(response, encoding="utf-8-sig") as content:
        returned = list(csv.reader(content))
    matched = {}
    for row in returned:
        if len(row) < 6 or row[2:4] != ["Match", "Exact"] or row[0] not in by_id:
            continue
        original = by_id[row[0]]
        if not re.search(rf"\b{re.escape(original['State'])}[,\s]+{re.escape(original['ZIP Code'][:5])}\b", row[4]):
            continue
        lon, lat = map(float, row[5].split(","))
        if valid_coordinate(lat, 90) and valid_coordinate(lon, 180):
            matched[row[0]] = (round(lat, 5), round(lon, 5))
    return matched


def build(cms_rows, usgs, states):
    by_state = defaultdict(list)
    candidates = Counter()
    unmatched = []
    locations = {}
    for row in cms_rows:
        state = row["State"]
        if state not in states or row["Emergency Services"].strip().casefold() != "yes":
            continue
        key = row["Facility ID"]
        candidates[state] += 1
        points = usgs.get(address_key(row["Address"], state, row["ZIP Code"]), ())
        if len(points) == 1:
            locations[key] = (next(iter(points)), "facility_point")
        else:
            unmatched.append(row)
    batches = [unmatched[i:i + 300] for i in range(0, len(unmatched), 300)]
    with ThreadPoolExecutor(max_workers=3) as pool:
        for result in pool.map(geocode, batches):
            locations.update({key: (location, "address_geocode") for key, location in result.items()})

    unplaced = Counter()
    for row in cms_rows:
        state, key = row["State"], row["Facility ID"]
        if state not in states or row["Emergency Services"].strip().casefold() != "yes":
            continue
        if key not in locations:
            unplaced[state] += 1
            continue
        (lat, lon), method = locations[key]
        by_state[state].append({
            "id": key, "kind": "hospital", "lat": lat, "lon": lon,
            "name": row["Facility Name"], "where": f'{row["Address"]}, {row["City/Town"]}, {state} {row["ZIP Code"]}',
            "access": "", "hours": "", "coordinate_kind": method,
        })
    return by_state, candidates, unplaced


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fetched-on", type=date.fromisoformat, required=True)
    parser.add_argument("--state", action="append", help="Update only the given postal jurisdiction codes")
    parser.add_argument("--output", type=Path, default=Path("site/data/regions"))
    args = parser.parse_args()
    states = json.loads(STATES.read_text(encoding="utf-8"))
    if args.state:
        if any(state not in states for state in args.state):
            parser.error("Unknown state or territory code")
        states = {state: states[state] for state in args.state}
    source_release, cms_rows = load_cms()
    grouped, candidates, unmatched = build(cms_rows, lookup_usgs(), states)
    args.output.mkdir(parents=True, exist_ok=True)
    for state, (name, lat, lon) in states.items():
        records = sorted(grouped[state], key=lambda row: row["id"])
        compact_write(args.output / f"hospital-{state.lower()}.json", {
            "schema_version": 1,
            "title": f"{name} · hospitals reporting emergency services",
            "jurisdiction": state,
            "center": [lat, lon],
            "bounds": None,
            "source": {
                "id": "cms-usgs", "url": CMS, "geometry_url": USGS, "license": "U.S. federal public data",
                "license_url": USGS_TERMS, "fetched_on": args.fetched_on.isoformat(), "extract_timestamp": source_release,
                "attribution": "Centers for Medicare & Medicaid Services, U.S. Geological Survey, and U.S. Census Bureau",
                "geocoder_url": CENSUS_GEOCODER,
                "note": "Published facility addresses matched to USGS or Census address points. The pin may be approximate; consult the dispatcher for emergency transport.",
            },
            "counts": {"hospital": len(records)} if records else {},
            "coverage": {"reporting_emergency_services": candidates[state], "without_unique_address_match": unmatched[state]},
            "records": records,
        })
    print(sum(candidates.values()) - sum(unmatched.values()), "mapped of", sum(candidates.values()), "CMS hospitals reporting emergency services", flush=True)


if __name__ == "__main__":
    main()

"""Import published equipment inventories from New York City and Chicago."""

import argparse
from collections import Counter
from datetime import date, datetime, timezone
import json
from pathlib import Path

from build_naloxone_regions import get_json
from catalog_io import compact_write
from normalize_aeds import valid_coordinate


DATA = Path(__file__).resolve().parents[1] / "site" / "data" / "regions"
NY = "https://data.cityofnewyork.us"
CHI = "https://data.cityofchicago.org"
CHICAGO_TYPES = {"aed": "aed", "automated external defibrillator": "aed", "stop the bleeding kit": "bleed"}


def text(row, key):
    return (row.get(key) or "").strip()


def point(row, key):
    coords = (row.get(key) or {}).get("coordinates", [])
    if len(coords) != 2:
        return None
    x, y = coords
    if valid_coordinate(y, 90) and valid_coordinate(x, 180) and (x or y):
        return round(y, 6), round(x, 6)
    return None


def nyc(row):
    where = point(row, "location_point")
    if not where or not (40.45 <= where[0] <= 40.95 and -74.28 <= where[1] <= -73.65):
        return None
    details = " · ".join(filter(None, (text(row, "address"), text(row, "floor"), text(row, "location_type"))))
    return ("aed", *where, text(row, "entity_name"), details, text(row, "last_updated")[:10])


def chicago(row):
    where = point(row, "location")
    kind = CHICAGO_TYPES.get(text(row, "device_type").lower())
    if not where or not kind or not (41.6 <= where[0] <= 42.05 and -88 <= where[1] <= -87.5):
        return None
    details = " · ".join(filter(None, (text(row, "address"), text(row, "location_in_building"))))
    return (kind, *where, text(row, "building_name"), details, "")


def emit(key, host, dataset, title, citation, state, centre, fields, transform, date_read):
    field_list = ",".join((*fields, ":id AS registry_id"))
    meta = get_json(f"{host}/api/views/{dataset}.json")
    updated = datetime.fromtimestamp(meta["rowsUpdatedAt"], timezone.utc).date().isoformat()
    url = f"{host}/resource/{dataset}.json"
    originals = []
    for offset in range(0, 30_000, 5000):
        page = get_json(url, **{"$limit": 5000, "$offset": offset, "$select": field_list, "$order": ":id"})
        originals.extend(page)
        if len(page) < 5000:
            break
    else:
        raise ValueError("City inventory exceeded the import limit")
    if len({row.get("registry_id") for row in originals}) != len(originals):
        raise ValueError("Duplicate publisher IDs in city inventory")
    mapped = {}
    for original in originals:
        result = transform(original)
        if not result or result in mapped:
            continue
        kind, lat, lon, name, where, last = result
        ident = original.get("registry_id")
        if not ident:
            raise ValueError("Missing publisher row ID")
        mapped[result] = {
            "id": str(ident), "kind": kind, "lat": lat, "lon": lon, "name": name, "where": where,
            "opening_hours_raw": "", "hours": "", "access": "",
            "coordinate_kind": "registry_point", "reported_equipment": True,
            "provider_reported_on": last if last else None,
        }
    records = list(mapped.values())
    if not records:
        raise ValueError(f"Empty dataset {dataset}")
    compact_write(DATA / f"equipment-{key}.json", {
        "schema_version": 1, "jurisdiction": state, "title": title, "center": centre, "bounds": None,
        "source": {
            "id": f"equipment-{key}", "url": f"{host}/d/{dataset}", "attribution": citation,
            "license": "City open-data terms", "license_url": f"{host}/d/{dataset}",
            "fetched_on": date_read, "extract_timestamp": updated,
            "note": "City inventory. Locations may be inside facilities. Confirm visitor access and current availability.",
        },
        "counts": dict(sorted(Counter(row["kind"] for row in records).items())),
        "coverage": {"source_rows": len(originals), "mapped_rows": len(records)},
        "records": records,
    })
    print(key, len(originals), dict(Counter(row["kind"] for row in records)), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fetched-on", type=date.fromisoformat, required=True)
    args = parser.parse_args()
    date_read = args.fetched_on.isoformat()
    emit("nyc", NY, "2er2-jqsx", "New York City · AED inventory",
         "NYC Department of Health and Mental Hygiene, NYC REMSCO and NYC Department of Education",
         "NY", [40.7306, -73.9866], ("location_point", "entity_name", "address", "floor", "location_type", "last_updated"),
         nyc, date_read)
    emit("chicago", CHI, "mrzc-49gi", "Safe Chicago · AED and bleeding-control inventory",
         "City of Chicago Office of Emergency Management and Communications",
         "IL", [41.8781, -87.6298], ("location", "building_name", "address", "location_in_building", "device_type"),
         chicago, date_read)


if __name__ == "__main__":
    main()

"""Normalize one public AED source export into a versioned research snapshot."""

import argparse
from collections import Counter
from datetime import date
import json
from pathlib import Path
import sys


DC_LAYER = "https://maps2.dcgis.dc.gov/dcgis/rest/services/DCGIS_DATA/Health_WebMercator/MapServer/9"
SOURCES = {
    "osm": {
        "url": "https://www.openstreetmap.org/",
        "license": "ODbL-1.0",
        "license_url": "https://www.openstreetmap.org/copyright",
        "attribution": "© OpenStreetMap contributors",
    },
    "dcgis": {
        "url": "https://www.arcgis.com/sharing/rest/content/items/ae96db0a66914f05ab09c83f9e9df15f",
        "license": "CC-BY-4.0",
        "license_url": "https://creativecommons.org/licenses/by/4.0/",
        "attribution": "DC GIS Open Data, DC Fire and EMS, and National AED Registry",
    },
}


def text_or_none(value):
    return (value.strip() or None) if isinstance(value, str) else None


def valid_id(value):
    return type(value) is int and value > 0


def valid_coordinate(value, limit):
    return type(value) in (int, float) and -limit <= value <= limit


def read_osm(row):
    tags = row.get("tags")
    if not isinstance(tags, dict):
        raise ValueError("missing_tags")
    if tags.get("emergency") != "defibrillator":
        return None
    kind, object_id = row.get("type"), row.get("id")
    if kind not in ("node", "way", "relation") or not valid_id(object_id):
        raise ValueError("invalid_identity")
    position = row if kind == "node" else row.get("center")
    if not isinstance(position, dict):
        raise ValueError("invalid_coordinates")
    return {
        "source_id": f"{kind}/{object_id}",
        "source_url": f"https://www.openstreetmap.org/{kind}/{object_id}",
        "lat": position.get("lat"),
        "lon": position.get("lon"),
        "coordinate_kind": "mapped_point" if kind == "node" else "feature_center",
        "name": text_or_none(tags.get("name")),
        "location_description": text_or_none(tags.get("defibrillator:location")),
        "opening_hours_raw": text_or_none(tags.get("opening_hours")),
        "access_raw": text_or_none(tags.get("access")),
    }


def read_dcgis(row):
    attributes, geometry = row.get("attributes"), row.get("geometry")
    if not isinstance(attributes, dict) or not valid_id(attributes.get("OBJECTID")):
        raise ValueError("invalid_identity")
    if not isinstance(geometry, dict):
        raise ValueError("invalid_coordinates")
    object_id = attributes["OBJECTID"]
    return {
        "source_id": str(object_id),
        "source_url": f"{DC_LAYER}/query?objectIds={object_id}&outSR=4326&f=pjson",
        "lat": geometry.get("y"),
        "lon": geometry.get("x"),
        "coordinate_kind": "registry_point",
        "name": text_or_none(attributes.get("LOCATIONNAME")),
        "location_description": text_or_none(attributes.get("PLACEMENTDETAILS")),
        "opening_hours_raw": None,
        "access_raw": None,
    }


def source_rows(source, payload):
    if not isinstance(payload, dict):
        raise ValueError("expected a source export object")
    error_key = "remark" if source == "osm" else "error"
    if error_key in payload:
        raise ValueError(f"{source} reported an error or incomplete response")
    if source == "dcgis":
        if payload.get("exceededTransferLimit"):
            raise ValueError("DC GIS response is truncated; collect all pages first")
        reference = payload.get("spatialReference")
        if not isinstance(reference, dict) or reference.get("wkid") != 4326:
            raise ValueError("DC GIS export must use WGS84 (outSR=4326)")
    key = "elements" if source == "osm" else "features"
    if not isinstance(payload.get(key), list):
        raise ValueError(f"expected a {key} array")
    return payload[key]


def normalize(source, payload, fetched_on, region):
    rows = source_rows(source, payload)
    read = read_osm if source == "osm" else read_dcgis
    devices_by_id = {}
    rejected = Counter()
    duplicates = skipped = 0
    for row in rows:
        try:
            if not isinstance(row, dict):
                raise ValueError("invalid_row")
            device = read(row)
            if device is None:
                skipped += 1
                continue
            if not (valid_coordinate(device["lat"], 90) and valid_coordinate(device["lon"], 180)):
                raise ValueError("invalid_coordinates")
        except ValueError as error:
            rejected[str(error)] += 1
            continue

        identity = device["source_id"]
        variants = devices_by_id.setdefault(identity, {})
        fingerprint = tuple(device.items())
        if fingerprint in variants:
            duplicates += 1
        variants[fingerprint] = device

    devices = []
    conflicts = []
    for identity, variants in sorted(devices_by_id.items()):
        if len(variants) > 1:
            conflicts.append(identity)
            continue
        device = next(iter(variants.values()))
        has_access_evidence = bool(device["access_raw"] or device["opening_hours_raw"])
        devices.append({
            "id": f"{source}:{identity}",
            "type": "aed",
            **device,
            "verification_state": "source_reported",
            "access_state": "reported" if has_access_evidence else "unknown",
            "observed_on": None,
        })

    return {
        "schema_version": 1,
        "region": region,
        "source": {"id": source, **SOURCES[source], "fetched_on": fetched_on},
        "coverage": {
            "input_rows": len(rows),
            "accepted_records": len(devices),
            "missing_opening_hours": sum(d["opening_hours_raw"] is None for d in devices),
            "with_reported_access_evidence": sum(d["access_state"] == "reported" for d in devices),
            "exact_duplicate_rows": duplicates,
            "conflicting_source_ids": conflicts,
            "rejected_rows_by_reason": dict(sorted(rejected.items())),
            "skipped_non_aed_rows": skipped,
        },
        "devices": devices,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", choices=SOURCES)
    parser.add_argument("input", type=Path)
    parser.add_argument("--fetched-on", required=True, type=date.fromisoformat)
    parser.add_argument("--region", required=True, help="Label describing the input export's coverage")
    args = parser.parse_args()
    try:
        payload = json.loads(args.input.read_text(encoding="utf-8"))
        snapshot = normalize(args.source, payload, args.fetched_on.isoformat(), args.region)
    except (OSError, ValueError) as error:
        parser.exit(1, f"Import failed: {error}\n")
    json.dump(snapshot, sys.stdout, indent=2, ensure_ascii=False, allow_nan=False)
    print()


if __name__ == "__main__":
    main()

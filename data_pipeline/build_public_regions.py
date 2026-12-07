"""Generate source-separated public registry snapshots for Find."""

import argparse
from datetime import date
from pathlib import Path

from catalog_io import compact_write
from download_dcgis import download
from normalize_aeds import DC_LAYER, SOURCES, text_or_none, valid_coordinate, valid_id


REGISTRIES = {
    "dc_registry": {
        "title": "Washington, DC · public AED registry",
        "center": [38.9072, -77.0369],
        "kind": "aed",
        "layer": DC_LAYER,
        "fields": ("OBJECTID", "LOCATIONNAME", "PLACEMENTDETAILS"),
        "source": {"id": "dcgis", **SOURCES["dcgis"]},
    },
    "vancouver_registry": {
        "title": "Vancouver · city AED inventory",
        "center": [49.2827, -123.1207],
        "kind": "aed",
        "layer": "https://services3.arcgis.com/qrcTTRTwUoS8N47o/arcgis/rest/services/paAED/FeatureServer/1",
        "fields": ("OBJECTID", "FACILITY_NAME", "LOCATION_DESCRIPTION"),
        "source": {
            "id": "vancouver",
            "attribution": "City of Vancouver",
            "url": "https://www.arcgis.com/sharing/rest/content/items/2e7e2b1906d4461a87d76ad9e731ab65",
            "license": "CC BY (publisher label)",
            "license_url": "https://www.arcgis.com/sharing/rest/content/items/2e7e2b1906d4461a87d76ad9e731ab65",
        },
    },
    "manitoba": {
        "title": "Manitoba · take-home naloxone providers",
        "center": [49.8951, -97.1384],
        "kind": "naloxone",
        "layer": "https://services.arcgis.com/mMUesHYPkXjaFGfS/arcgis/rest/services/Naloxone_Distributors_Take_Home_Program/FeatureServer/0",
        "fields": ("ObjectId", "Distributor", "Address"),
        "where": "UPPER(Participating) = 'Y'",
        "source": {
            "id": "manitoba",
            "attribution": "Contains information licensed under the Manitoba Open Data Licence (OpenMB)",
            "url": "https://www.arcgis.com/sharing/rest/content/items/a1d477630d1c4eb097b2ab9ba7f8ac56",
            "license": "Manitoba Open Data Licence",
            "license_url": "https://www.gov.mb.ca/legal/copyright.html",
            "note": "Listed take-home distribution sites. Call ahead to check eligibility, hours and supply.",
        },
    },
}


def build(config, fetched_on):
    id_key, name_key, description_key = config["fields"]
    layer = config["layer"]
    payload = download(layer, id_key, (name_key, description_key), config.get("where", "1=1"))
    rows = []
    for feature in payload["features"]:
        attributes = feature["attributes"]
        geom = feature.get("geometry") or {}
        lat, lon = geom.get("y"), geom.get("x")
        key = attributes[id_key]
        if not (valid_id(key) and valid_coordinate(lat, 90) and valid_coordinate(lon, 180)):
            continue
        rows.append({
            "id": str(key),
            "kind": config["kind"],
            "lat": round(lat, 6),
            "lon": round(lon, 6),
            "name": text_or_none(attributes.get(name_key)) or "",
            "where": text_or_none(attributes.get(description_key)) or "",
            "hours": "",
            "access": "",
            "coordinate_kind": "registry_point",
        })
    return {
        "schema_version": 1,
        "title": config["title"],
        "center": config["center"],
        "bounds": None,
        "source": {**config["source"], "layer_url": layer, "fetched_on": fetched_on},
        "counts": {config["kind"]: len(rows)},
        "rejected_coordinates_or_ids": len(payload["features"]) - len(rows),
        "records": rows,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fetched-on", type=date.fromisoformat, required=True)
    parser.add_argument("--output", type=Path, default=Path("site/data/regions"))
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    for key, config in REGISTRIES.items():
        snapshot = build(config, args.fetched_on.isoformat())
        compact_write(args.output / f"{key}.json", snapshot)
        print(key, snapshot["counts"], flush=True)


if __name__ == "__main__":
    main()

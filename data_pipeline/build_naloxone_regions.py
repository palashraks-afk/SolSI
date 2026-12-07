"""Build snapshots from public health naloxone directories with documented reuse."""

import argparse
from datetime import date, datetime, timezone
import json
from pathlib import Path
from time import sleep
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import urlopen

from catalog_io import compact_write
from download_dcgis import download
from normalize_aeds import text_or_none, valid_coordinate


BASE = Path(__file__).resolve().parents[1] / "site" / "data"
CT = "https://data.ct.gov/resource/c78t-hiax.json"
PA = "https://data.pa.gov/resource/ysdx-4vmi.json"
AUSTIN_ID = "1e8d56dd01354943beb4a0e4c9920637"
WORCESTER_ID = "6adab511c81f41b2a6306334e99d4a89"
AUSTIN = "https://services.arcgis.com/0L95CJ0VTaxqcmED/arcgis/rest/services/Naloxone_Distribution_Sites_-_Austin_Travis_County_view/FeatureServer/0"
WORCESTER = "https://services1.arcgis.com/j8dqo2DJE7mVUBU1/arcgis/rest/services/Naloxone_Locations/FeatureServer/0"


def get_json(url, **params):
    target = url + ("?" + urlencode(params) if params else "")
    for attempt in range(3):
        try:
            with urlopen(target, timeout=45) as response:
                return json.load(response)
        except HTTPError as error:
            if error.code not in {429, 500, 502, 503, 504} or attempt == 2:
                raise
            sleep(2 ** attempt)


def socrata(url, ordering, fields=None):
    count = int(get_json(url, **{"$select": "count(*)"})[0]["count"])
    result = []
    fields = {"$select": fields} if fields else {}
    for offset in range(0, count, 1000):
        result.extend(get_json(url, **{"$order": ordering, "$limit": 1000, "$offset": offset, **fields}))
    if len(result) != count:
        raise ValueError("Incomplete Socrata source")
    return result


def record(ident, lon, lat, name, address, hours="", website="", provider_date=None):
    if not ident or not name or not valid_coordinate(lat, 90) or not valid_coordinate(lon, 180):
        return None
    return {
        "id": str(ident), "kind": "naloxone", "lat": round(lat, 6), "lon": round(lon, 6),
        "name": name.strip(), "where": address.strip(), "hours": hours.strip(),
        "access": "", "coordinate_kind": "registry_point", "provider_listed": True,
        "website": website.strip(), "provider_reported_on": provider_date,
    }


def ct_records():
    for row in socrata(CT, "credential"):
        point = row.get("geocoded_column", {}).get("coordinates", [])
        if len(point) != 2 or row.get("state") != "CT":
            continue
        address = ", ".join(filter(None, [row.get("address"), row.get("city"), row.get("zip_code")]))
        result = record(row.get("credential"), *point, row.get("pharmacy_name"), address)
        if result:
            yield result


def arc_records(layer, name, address, fields, state, date_key=None):
    for feature in download(layer, "OBJECTID", ("State", name, address, *fields))["features"]:
        a = feature["attributes"]
        g = feature.get("geometry") or {}
        if (a.get("State") or "").strip().casefold() not in state:
            continue
        verified = a.get(date_key) if date_key else None
        verified = datetime.fromtimestamp(verified / 1000, timezone.utc).date().isoformat() if isinstance(verified, (int, float)) and verified > 0 else None
        result = record(a["OBJECTID"], g.get("x"), g.get("y"), a.get(name), a.get(address) or "",
                        text_or_none(a.get("Hours")) or "", text_or_none(a.get("Website")) or "", verified)
        if result:
            yield result


def snapshot(key, title, state, center, source, records, fetched_on):
    records = sorted({row["id"]: row for row in records}.values(), key=lambda row: row["id"])
    if not records:
        raise ValueError(f"Empty provider source {key}")
    compact_write(BASE / "regions" / f"naloxone-{key}.json", {
        "schema_version": 1, "jurisdiction": state, "title": title, "center": center, "bounds": None,
        "source": {**source, "fetched_on": fetched_on},
        "counts": {"naloxone": len(records)}, "records": records,
    })
    print(key, len(records), sum(bool(row["hours"]) for row in records), "with listed provider hours", flush=True)


def pa_pharmacies():
    for row in socrata(PA, "licensenumber"):
        point = row.get("georeferenced_column", {}).get("coordinates", [])
        name = (row.get("fullname") or "").strip()
        ident = row.get("licensenumber")
        if len(point) == 2 and ident and name and all(valid_coordinate(value, limit) for value, limit in zip(point, (180, 90))):
            lon, lat = point
            if row.get("pstate", "").lower() == "pennsylvania":
                yield ["pharmacy", round(lat, 5), round(lon, 5), name, "", "pa", ident]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fetched-on", type=date.fromisoformat, required=True)
    parser.add_argument("--pa-pharmacies", type=Path, required=True, help="Write PA pharmacy facility leads separately")
    args = parser.parse_args()
    fetched_on = args.fetched_on.isoformat()
    for key, title, state, center, attribution, url, rights, records in [
        ("ct", "Connecticut · pharmacies listed for naloxone", "CT", [41.77, -72.67], "State of Connecticut Open Data",
         "https://data.ct.gov/d/c78t-hiax", "Public Domain", ct_records()),
        ("austin", "Austin and Travis County · naloxone distribution", "TX", [30.27, -97.74],
         "Austin Public Health, City of Austin, and Travis County Health and Human Services",
         f"https://www.arcgis.com/sharing/rest/content/items/{AUSTIN_ID}", "Publisher public-data terms",
         arc_records(AUSTIN, "Organization", "Address", ("Hours", "Website", "VerifiedOn"), {"tx", "texas"}, "VerifiedOn")),
        ("worcester", "Worcester, Massachusetts · naloxone locations", "MA", [42.26, -71.80], "City of Worcester Division of Public Health and GIS",
         f"https://www.arcgis.com/sharing/rest/content/items/{WORCESTER_ID}", "Free distribution with attribution",
         arc_records(WORCESTER, "Organization_Name", "Address", ("Hours", "Website"), {"ma", "massachusetts"})),
    ]:
        snapshot(key, title, state, center, {
            "id": f"naloxone-{key}", "url": url, "attribution": attribution, "license": rights, "license_url": url,
            "note": "The publisher lists these locations for naloxone. Call ahead for current stock, access and any eligibility requirements.",
        }, records, fetched_on)
    rows = list(pa_pharmacies())
    if not rows:
        raise ValueError("Empty Pennsylvania pharmacy export")
    compact_write(args.pa_pharmacies, rows)
    print("PA candidate pharmacies", len(rows), flush=True)


if __name__ == "__main__":
    main()

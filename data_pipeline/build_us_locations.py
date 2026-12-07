"""Build browser-local place, approximate ZIP, and state lookups from Census TIGERweb."""

from concurrent.futures import ThreadPoolExecutor
from datetime import date
import json
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

from catalog_io import compact_write


BASE = "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb"
STATES = f"{BASE}/State_County/MapServer/0"
PLACES = f"{BASE}/Places_CouSub_ConCity_SubMCD/MapServer"
ZIP_AREAS = f"{BASE}/PUMA_TAD_TAZ_UGA_ZCTA/MapServer/1"
OUTPUT = Path("site/data")
CONFIG = Path(__file__).with_name("us_states.json")


def query(layer, **params):
    with urlopen(f"{layer}/query?" + urlencode({"where": "1=1", "f": "json", **params}), timeout=90) as response:
        data = json.load(response)
    if "error" in data:
        raise ValueError(data["error"])
    return data


def attributes(layer, fields):
    count = query(layer, returnCountOnly="true")["count"]
    rows = []
    for offset in range(0, count, 5000):
        page = query(layer, outFields=fields, returnGeometry="false", orderByFields="OBJECTID ASC",
                     resultOffset=offset, resultRecordCount=5000)
        rows.extend(row["attributes"] for row in page["features"])
    if len(rows) != count:
        raise ValueError(f"Incomplete Census layer {layer}")
    return rows


def point(row):
    lat, lon = round(float(row["INTPTLAT"]), 5), round(float(row["INTPTLON"]), 5)
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise ValueError("Invalid Census point")
    return lat, lon


def main():
    config = json.loads(CONFIG.read_text(encoding="utf-8"))
    fields = "BASENAME,STATE,INTPTLAT,INTPTLON,OBJECTID"
    with ThreadPoolExecutor(max_workers=4) as pool:
        states = pool.submit(query, STATES, f="geojson", outFields="STUSAB,STATE,NAME", returnGeometry="true",
                             outSR=4326, maxAllowableOffset=".012", geometryPrecision=4)
        incorporated = pool.submit(attributes, f"{PLACES}/4", fields)
        designated = pool.submit(attributes, f"{PLACES}/5", fields)
        postal = pool.submit(attributes, ZIP_AREAS, "ZCTA5,INTPTLAT,INTPTLON,OBJECTID")
        features = [f for f in states.result()["features"] if f["properties"]["STUSAB"] in config]
        by_fips = {f["properties"]["STATE"]: f["properties"]["STUSAB"] for f in features}
        if set(by_fips.values()) != set(config):
            raise ValueError("Census boundaries do not cover the configured state catalog")
        places = sorted({
            (row["BASENAME"], by_fips[row["STATE"]], *point(row))
            for row in incorporated.result() + designated.result() if row["STATE"] in by_fips
        })
        all_postal = postal.result()
        zips = {row["ZCTA5"]: point(row) for row in all_postal}
        if len(zips) != len(all_postal):
            raise ValueError("Duplicate Census ZCTA code")
    source = {"attribution": "U.S. Census Bureau, TIGERweb", "retrieved_on": date.today().isoformat()}
    compact_write(OUTPUT / "us-states.json", {"source": {**source, "url": STATES}, "features": features})
    compact_write(OUTPUT / "us-places.json", {"source": {**source, "url": PLACES}, "places": places})
    compact_write(OUTPUT / "us-zips.json", {"source": {**source, "url": ZIP_AREAS}, "zips": zips})
    print(len(features), "jurisdictions,", len(places), "places,", len(zips), "ZIP areas", flush=True)


if __name__ == "__main__":
    main()

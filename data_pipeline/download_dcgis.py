"""Download the public DC GIS AED layer as a WGS84 ArcGIS JSON export."""

import json
import sys
from urllib.parse import urlencode
from urllib.request import urlopen

from normalize_aeds import DC_LAYER


PAGE_SIZE = 1000


def query(**params):
    url = f"{DC_LAYER}/query?" + urlencode({"f": "json", "where": "1=1", **params})
    with urlopen(url, timeout=30) as response:
        payload = json.load(response)
    if "error" in payload:
        raise ValueError(f"DC GIS query failed: {payload['error']}")
    return payload


def download():
    count = query(returnCountOnly="true")["count"]
    features = []
    for offset in range(0, count, PAGE_SIZE):
        page = query(
            outSR=4326,
            outFields="OBJECTID,LOCATIONNAME,PLACEMENTDETAILS",
            orderByFields="OBJECTID ASC",
            resultOffset=offset,
            resultRecordCount=PAGE_SIZE,
        )
        expected = min(PAGE_SIZE, count - offset)
        if page["spatialReference"]["wkid"] != 4326 or len(page["features"]) != expected:
            raise ValueError("Unexpected page size or projection; retry the export")
        features.extend(page["features"])

    identities = [feature["attributes"]["OBJECTID"] for feature in features]
    if len(set(identities)) != count or query(returnCountOnly="true")["count"] != count:
        raise ValueError("DC GIS record count or IDs changed during download; retry the export")
    return {"spatialReference": {"wkid": 4326}, "features": features}


if __name__ == "__main__":
    try:
        snapshot = download()
    except (OSError, ValueError, KeyError) as error:
        sys.exit(f"Download failed: {error}")
    json.dump(snapshot, sys.stdout, indent=2, ensure_ascii=False)
    print()

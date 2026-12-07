"""Download the other item types around each map area into site/data/places.json.

Records (c) OpenStreetMap contributors, ODbL. Run: python model/places.py
"""
import json, os, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MIRRORS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter",
           "https://maps.mail.ru/osm/tools/overpass/api/interpreter"]
# key: centre, half height, half width (degrees)
AREAS = {"zrh": (47.3769, 8.5417, .03, .045), "cph": (55.6761, 12.5683, .03, .05), "london": (51.5155, -.12, .025, .04),
         "seattle": (47.6097, -122.3331, .03, .045), "inland": (34.0556, -117.1825, .12, .16)}
KINDS = {("emergency", "first_aid_kit"): "firstaid", ("emergency", "fire_extinguisher"): "extinguisher",
         ("emergency", "life_ring"): "lifering", ("emergency", "phone"): "phone",
         ("emergency", "emergency_ward_entrance"): "er", ("amenity", "pharmacy"): "pharmacy"}


def fetch(query):
    for attempt in range(9):
        url = MIRRORS[attempt % len(MIRRORS)]
        try:
            req = urllib.request.Request(url, urllib.parse.urlencode({"data": query}).encode(), {"User-Agent": "student-map-research/1.0"})
            return json.load(urllib.request.urlopen(req, timeout=120))["elements"]
        except Exception as err:
            print("retry", url, err, flush=True)
            time.sleep(8)
    raise SystemExit("could not download")


def main():
    out = {}
    for key, (lat, lon, dy, dx) in AREAS.items():
        box = f"({lat - dy},{lon - dx},{lat + dy},{lon + dx})"
        query = "[out:json][timeout:90];(" + "".join(f'nwr["{k}"="{v}"]{box};' for k, v in KINDS) + ");out center tags;"
        rows = []
        for el in fetch(query):
            tags = el.get("tags", {})
            kind = next((name for (k, v), name in KINDS.items() if tags.get(k) == v), None)
            at = el if "lat" in el else el.get("center")
            if kind and at:
                rows.append({"kind": kind, "lat": round(at["lat"], 5), "lon": round(at["lon"], 5),
                             "name": tags.get("name", "")[:60], "hours": tags.get("opening_hours", "")[:40]})
        out[key] = rows
        print(key, {n: sum(r["kind"] == n for r in rows) for n in KINDS.values()}, flush=True)
        time.sleep(3)
    json.dump(out, open(os.path.join(ROOT, "site", "data", "places.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()

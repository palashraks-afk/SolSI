"""Download every mapped defibrillator in the world, and the other item types, from OpenStreetMap.

Records (c) OpenStreetMap contributors, ODbL. Usage: python model/download.py <empty data folder>
"""
import json, os, sys, time, urllib.parse, urllib.request

MIRRORS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter",
           "https://maps.mail.ru/osm/tools/overpass/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]
US = ["(24,-125,50,-66)", "(51,-180,72,-129)", "(18,-161,23,-154)"]  # lower 48, Alaska, Hawaii
PLACES = ['["emergency"="first_aid_kit"]', '["emergency"="fire_extinguisher"]', '["emergency"="life_ring"]', '["emergency"="phone"]',
          '["emergency"="emergency_ward_entrance"]', '["amenity"="pharmacy"]', '["emergency"="bleed_control_kit"]']


def ask(query, tries=12):
    req = urllib.request.Request
    for attempt in range(tries):
        url = MIRRORS[attempt % len(MIRRORS)]
        try:
            data = urllib.parse.urlencode({"data": query}).encode()
            got = json.load(urllib.request.urlopen(req(url, data, {"User-Agent": "student-map-research/1.0"}), timeout=400))
            if "error" in str(got.get("remark", "")).lower():
                raise RuntimeError(got["remark"][:80])
            return got
        except Exception as err:
            print("  retry", url.split("/")[2], str(err)[:80], flush=True)
            time.sleep(15 + 5 * attempt)
    return None


def save(folder, name, got):
    json.dump(got["elements"], open(os.path.join(folder, name + ".json"), "w", encoding="utf-8"), ensure_ascii=False)
    print(name, len(got["elements"]), got.get("osm3s", {}).get("timestamp_osm_base"), flush=True)


def aeds(folder, box, depth=0):
    """Split a box into quarters whenever the server cannot answer it in one go."""
    s, w, n, e = box
    name = f"aed_{s}_{w}_{n}_{e}"
    if os.path.exists(os.path.join(folder, name + ".json")):
        return
    got = ask(f'[out:json][timeout:300][maxsize:536870912];node["emergency"="defibrillator"]({s},{w},{n},{e});out meta;', tries=4)
    if got:
        save(folder, name, got)
        time.sleep(6)
    elif depth < 3:
        a, b = (s + n) / 2, (w + e) / 2
        for part in [(s, w, a, b), (s, b, a, e), (a, w, n, b), (a, b, n, e)]:
            aeds(folder, part, depth + 1)
    else:
        print("FAILED", name, flush=True)


def main(folder):
    for box in [(-90, -180, 0, 180), (0, -180, 90, -30), (0, -30, 48, 15), (48, -30, 52, 15), (52, -30, 90, 15), (0, 15, 48, 180), (48, 15, 90, 180)]:
        aeds(folder, box)
    for i, tag in enumerate(PLACES):
        if os.path.exists(os.path.join(folder, f"us_{i}.json")):
            continue
        got = ask("[out:json][timeout:300];(" + "".join(f"nwr{tag}{box};" for box in US) + ");out center tags;")
        if got:
            save(folder, f"us_{i}", got)
        time.sleep(8)
    print("DONE", flush=True)


if __name__ == "__main__":
    main(sys.argv[1])

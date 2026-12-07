"""Cut the world download into one-degree files the website can load, with an estimate for each
defibrillator that lists no hours. Records (c) OpenStreetMap contributors, ODbL.

Usage: python model/worldmap.py <first-study data folder> <new world data folder>
"""
import glob, json, math, os, random, shutil, sys
import numpy as np
from common import load, labelled, y_of, LEAK
from compare import Data, predict, block

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "site", "data", "world")
KINDS = {("emergency", "first_aid_kit"): "firstaid", ("emergency", "fire_extinguisher"): "extinguisher",
         ("emergency", "life_ring"): "lifering", ("emergency", "phone"): "phone", ("emergency", "emergency_ward_entrance"): "er",
         ("amenity", "pharmacy"): "pharmacy", ("emergency", "bleed_control_kit"): "bleed"}


def write(sub, tiles):
    folder = os.path.join(OUT, sub)
    shutil.rmtree(folder, ignore_errors=True)
    os.makedirs(folder)
    for key, rows in tiles.items():
        json.dump(rows, open(os.path.join(folder, key + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    return sorted(tiles)


def tile(lat, lon):
    return f"{math.floor(lat)}_{math.floor(lon)}"


def main(old_folder, new_folder):
    choice = json.load(open(os.path.join(ROOT, "model", "choice.json")))
    everything = {e["id"]: e for e in load(old_folder)}
    current = load(new_folder, "aed_*.json")
    everything.update({e["id"]: e for e in current})
    known = sorted(labelled(list(everything.values())), key=lambda e: e["id"])
    blank = [e for e in current if not e["tags"].get("opening_hours", "").strip()]
    data = Data(known, y_of(known), blank, np.array([block(e) for e in known]))
    chosen = choice["chosen"]
    names = choice["top_three"] if chosen == "Average of the three best" else [chosen]
    p = sum(predict(n, data)[1] for n in names) / len(names)
    guess = {e["id"]: round(float(v), 3) for e, v in zip(blank, p)}

    tiles = {}
    for e in current:
        t = e["tags"]
        where = LEAK.sub("", t.get("defibrillator:location", t.get("description", "")))[:90].strip()
        tiles.setdefault(tile(e["lat"], e["lon"]), []).append(
            [round(e["lat"], 5), round(e["lon"], 5), t.get("opening_hours", "").strip()[:40], guess.get(e["id"], 0), where])
    aed = write("aed", tiles)

    places, counts = {}, {}
    for path in glob.glob(os.path.join(new_folder, "us_*.json")):
        for el in json.load(open(path, encoding="utf-8")):
            t, at = el.get("tags", {}), el if "lat" in el else el.get("center")
            kind = next((n for (k, v), n in KINDS.items() if t.get(k) == v), None)
            if kind and at:
                counts[kind] = counts.get(kind, 0) + 1
                places.setdefault(tile(at["lat"], at["lon"]), []).append(
                    [kind, round(at["lat"], 5), round(at["lon"], 5), t.get("name", "")[:60], t.get("opening_hours", "")[:40]])
    us = write("us", places)
    info = {"aed": aed, "us": us, "aed_total": len(current), "aed_estimated": len(blank), "labelled": len(known), "us_counts": counts, "model": chosen}
    json.dump(info, open(os.path.join(OUT, "index.json"), "w"), separators=(",", ":"))
    # A random sample of dots for the world picture on the About page.
    some = random.Random(7).sample(current, min(14000, len(current)))
    silent = len(blank)
    json.dump({"total": len(current), "listed": len(current) - silent, "silent": silent,
               "points": [[round(e["lat"], 2), round(e["lon"], 2), int(e["tags"].get("opening_hours", "").strip() == "24/7")] for e in some]},
              open(os.path.join(OUT, "sample.json"), "w"), separators=(",", ":"))
    print({k: v for k, v in info.items() if k not in ("aed", "us")}, len(aed), "aed tiles", len(us), "us tiles")


if __name__ == "__main__":
    main(*sys.argv[1:3])

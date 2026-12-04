"""Run the pre-written tests (see PROTOCOL.md) and write every number the website shows.

Usage: python model/confirm.py <data folder>   (records (c) OpenStreetMap contributors, ODbL)
"""
import json, math, os, random, sys
import numpy as np
from sklearn.metrics import balanced_accuracy_score, brier_score_loss, roc_auc_score
from common import load, labelled, y_of, in_dev, cell_of, text_of, struct_of, Rule, Model, best_threshold, cross_predict, LEAK
from route import simulate

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "site", "data")


def metrics(name, y, p, call):
    return {"name": name, "balanced_accuracy": round(float(balanced_accuracy_score(y, call)), 3),
            "auc": round(float(roc_auc_score(y, p)), 3), "brier": round(float(brier_score_loss(y, p)), 3)}


def boot(cells, stat, rounds=2000, seed=11):
    """95% interval of a difference, resampling whole map cells."""
    ids = {}
    for i, c in enumerate(cells):
        ids.setdefault(c, []).append(i)
    keys, r, out = list(ids), random.Random(seed), []
    while len(out) < rounds:
        idx = np.concatenate([ids[r.choice(keys)] for _ in keys])
        v = stat(idx)
        if v is not None:
            out.append(v)
    out.sort()
    return [round(float(out[int(.025 * rounds)]), 4), round(float(out[int(.975 * rounds)]), 4)]


def region(lat, lon):
    boxes = [("United States and Canada", 24, -170, 75, -50), ("Latin America", -60, -120, 24, -30), ("UK and Ireland", 49.9, -11, 61, 1.9),
             ("Switzerland and Austria", 45.8, 5.9, 48.3, 17.2), ("Germany", 47.3, 5.9, 55.1, 15.1), ("France", 41, -5, 49.4, 8.3),
             ("Benelux", 49.4, 2.5, 53.7, 7.3), ("Southern Europe", 35, -10, 46, 29), ("Nordics", 54.5, 4, 72, 32),
             ("Eastern Europe", 43, 15, 55, 45), ("Asia", -10, 45, 70, 150), ("Oceania", -50, 110, -5, 180)]
    for n, a, b, c, d in boxes:
        if a <= lat < c and b <= lon < d:
            return n
    return "Elsewhere"


def calibration(y, p, bins=10):
    out = []
    for i in range(bins):
        m = (p >= i / bins) & ((p < (i + 1) / bins) if i < bins - 1 else (p <= 1))
        if m.sum():
            out.append({"predicted": round(float(p[m].mean()), 3), "actual": round(float(y[m].mean()), 3), "n": int(m.sum())})
    return out


def main(folder):
    everything = load(folder)
    lab = labelled(everything)
    dev = [e for e in lab if in_dev(e)]
    new = [e for e in lab if not in_dev(e)]
    yd, yn = y_of(dev), y_of(new)
    print(f"all records {len(everything)}  labelled {len(lab)}  development {len(dev)}  confirmation {len(new)}")

    model = Model("text").fit(dev, yd)
    rule = Rule().fit(dev, yd)
    tm, tr = best_threshold(yd, model.predict(dev)), best_threshold(yd, rule.predict(dev))
    pm, pr = model.predict(new), rule.predict(new)
    cm, cr = pm >= tm, pr >= tr
    rows = [metrics("Simple rule: indoor means limited", yn, pr, cr), metrics("Our model (frozen before this test)", yn, pm, cm)]
    cells = [cell_of(e) for e in new]

    def d_ba(i):
        if yn[i].min() == yn[i].max():
            return None
        return balanced_accuracy_score(yn[i], cm[i]) - balanced_accuracy_score(yn[i], cr[i])
    h1_diff = rows[1]["balanced_accuracy"] - rows[0]["balanced_accuracy"]
    h1_ci = boot(cells, d_ba)
    h1 = {"difference": round(h1_diff, 4), "interval": h1_ci, "passed": bool(h1_diff >= .02 and h1_ci[0] > 0)}

    blind = np.array([not e["tags"].get("indoor") for e in new])
    bm, br = brier_score_loss(yn[blind], pm[blind]), brier_score_loss(yn[blind], pr[blind])
    bcells = [c for c, b in zip(cells, blind) if b]
    err = (pr[blind] - yn[blind]) ** 2 - (pm[blind] - yn[blind]) ** 2
    h2_ci = boot(bcells, lambda i: err[i].mean())
    h2 = {"n": int(blind.sum()), "brier_model": round(float(bm), 4), "brier_rule": round(float(br), 4),
          "auc_model": round(float(roc_auc_score(yn[blind], pm[blind])), 3), "difference": round(float(br - bm), 4),
          "interval": h2_ci, "passed": bool(br - bm > 0 and h2_ci[0] > 0)}
    print("H1", h1, "\nH2", h2)

    probs = {e["id"]: (float(a), float(b)) for e, a, b in zip(new, pm, pr)}
    route = simulate(new, probs, float(yd.mean()))
    print("H3", route["h3"])

    # Exploratory (not pre-written): how well does the same recipe do when trained on everything?
    groups = np.array([cell_of(e) for e in lab])
    y = y_of(lab)
    pa, ca = cross_predict(lambda: Model("text"), lab, y, groups)
    ra, rca = cross_predict(Rule, lab, y, groups)
    explore = [metrics("Simple rule", y, ra, rca), metrics("Model trained on all other places", y, pa, ca)]
    print("exploratory", explore)

    os.makedirs(OUT, exist_ok=True)
    regions = {}
    for e, yy, a, b in zip(new, yn, cm, cr):
        v = regions.setdefault(region(e["lat"], e["lon"]), [[], [], []])
        v[0].append(yy); v[1].append(a); v[2].append(b)
    table = []
    for k, (t, a, b) in regions.items():
        t = np.array(t)
        both = t.min() != t.max()
        table.append({"region": k, "n": len(t), "share247": round(float(t.mean()), 3),
                      "model": round(float(balanced_accuracy_score(t, a)), 3) if both else None,
                      "rule": round(float(balanced_accuracy_score(t, b)), 3) if both else None})
    table.sort(key=lambda r: -r["n"])
    dots = [[round(e["lat"], 2), round(e["lon"], 2), int(v)] for e, v in zip(lab, y)]
    random.Random(5).shuffle(dots)
    json.dump({"records": len(everything), "labelled": len(lab), "open247": int(y.sum()), "limited": int(len(y) - y.sum()),
               "development": len(dev), "confirmation": len(new), "cells": len(set(cells)), "rows": rows, "h1": h1, "h2": h2,
               "exploratory": explore, "calibration": calibration(yn, pm), "regions": table, "dots": dots[:4000]},
              open(os.path.join(OUT, "model.json"), "w", encoding="utf-8"), separators=(",", ":"))
    json.dump(route, open(os.path.join(OUT, "route.json"), "w"), separators=(",", ":"))

    # Map areas for the Find page. The full model (all labelled data) scores unlabelled devices;
    # labelled devices keep a held-out estimate so nothing shown is a memorised answer.
    full = Model("text").fit(lab, y)
    held = {e["id"]: float(p) for e, p in zip(lab, pa)}
    areas = []
    for key, title in [("zrh", "Zurich, Switzerland"), ("cph", "Copenhagen, Denmark"), ("london", "London, England"),
                       ("seattle", "Seattle, Washington"), ("inland", "Inland Empire, California")]:
        path = next((p for p in (os.path.join(folder, f"area2_{key}.json"), os.path.join(folder, f"area_{key}.json")) if os.path.exists(p)), None)
        if not path:
            continue
        items = [e for e in json.load(open(path, encoding="utf-8")) if e.get("type") == "node"]
        pred = full.predict(items)
        out = [{"id": e["id"], "lat": round(e["lat"], 6), "lon": round(e["lon"], 6), "hours": e["tags"].get("opening_hours", "").strip()[:60],
                "p247": round(held.get(e["id"], float(p)), 3),
                "where": LEAK.sub("", e["tags"].get("defibrillator:location", e["tags"].get("description", "")))[:90].strip(),
                "indoor": e["tags"].get("indoor", ""), "access": e["tags"].get("access", "")} for e, p in zip(items, pred)]
        json.dump({"title": title, "devices": out}, open(os.path.join(OUT, f"area_{key}.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        areas.append({"key": key, "title": title, "n": len(out)})
        print("area", key, len(out))
    json.dump(areas, open(os.path.join(OUT, "areas.json"), "w", encoding="utf-8"), ensure_ascii=False)

    path = os.path.join(folder, "items_world.json")
    if os.path.exists(path):
        items = []
        for e in json.load(open(path, encoding="utf-8")):
            t = e.get("tags", {})
            kind = "bleed" if t.get("emergency") == "bleed_control_kit" else "naloxone"
            items.append({"kind": kind, "lat": round(e["lat"], 5), "lon": round(e["lon"], 5), "name": t.get("name", "")[:60], "hours": t.get("opening_hours", "")[:40]})
        json.dump(items, open(os.path.join(OUT, "items.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        print("other items", sum(i["kind"] == "bleed" for i in items), "bleed kits,", sum(i["kind"] == "naloxone" for i in items), "naloxone")


if __name__ == "__main__":
    main(sys.argv[1])

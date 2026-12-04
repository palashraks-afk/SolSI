"""Train and test a model that guesses whether a mapped defibrillator (AED) is
open 24/7 from its other OpenStreetMap tags.

Data: OpenStreetMap contributors, ODbL (https://www.openstreetmap.org/copyright).
Label: opening_hours == "24/7" (1) vs any other stated hours (0).
The test is spatial: whole map cells are held out, so the model is scored on
places it never saw.

Usage: python model/train.py <folder with downloaded *.json files>
"""
import glob, json, math, os, re, sys
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score, brier_score_loss, roc_auc_score
from sklearn.model_selection import GroupKFold
from scipy.sparse import hstack, csr_matrix

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "site", "data")

TEXT_KEYS = ["defibrillator:location", "defibrillator:location:de", "defibrillator:location:en",
             "description", "name", "operator", "location", "note"]
CAT = ["indoor", "access", "operator:type", "defibrillator:cabinet", "locked", "wheelchair",
       "emergency:phone", "defibrillator:code"]
# Anything that states or restates the hours must never reach the model.
LEAK = re.compile(r"24\s*/\s*7|24\s*h|24 ?hours|rund um die uhr|d[øo]gn|opening|[öo]ffnungs|horaire|uren|\d{1,2}[:.h]\d{2}", re.I)


def load(folder):
    seen = {}
    for path in glob.glob(os.path.join(folder, "*.json")):
        for el in json.load(open(path, encoding="utf-8")):
            if el.get("type") == "node" and el.get("tags", {}).get("emergency") == "defibrillator":
                seen[el["id"]] = el
    return list(seen.values())


def text_of(tags):
    t = " ".join(str(tags.get(k, "")) for k in TEXT_KEYS)
    return LEAK.sub(" ", t).lower()


def struct_of(tags):
    row = []
    for k in CAT:
        v = str(tags.get(k, "")).lower()
        row += [float(v == "yes"), float(v == "no"), float(v not in ("", "yes", "no")), float(v == "")]
    access = str(tags.get("access", "")).lower()
    row += [float(access in ("public", "permissive")), float(access in ("private", "customers", "permit"))]
    row += [float("level" in tags), float("phone" in tags or "contact:phone" in tags),
            float(len(text_of(tags).split()))]
    return row


def evaluate(name, y, p):
    return {"name": name,
            "balanced_accuracy": round(float(balanced_accuracy_score(y, p >= 0.5)), 3),
            "auc": round(float(roc_auc_score(y, p)), 3),
            "brier": round(float(brier_score_loss(y, p)), 3)}


def calibration(y, p, bins=10):
    out = []
    for i in range(bins):
        m = (p >= i / bins) & (p < (i + 1) / bins if i < bins - 1 else p <= 1)
        if m.sum():
            out.append({"predicted": round(float(p[m].mean()), 3), "actual": round(float(y[m].mean()), 3), "n": int(m.sum())})
    return out


def main(folder):
    els = load(folder)
    lab = [e for e in els if e["tags"].get("opening_hours", "").strip()]
    y = np.array([e["tags"]["opening_hours"].strip() == "24/7" for e in lab], dtype=int)
    # 1-degree cells are the held-out unit (~100 km), so neighbours never straddle train and test.
    cells = np.array([f"{math.floor(e['lat'])}_{math.floor(e['lon'])}" for e in lab])
    texts = [text_of(e["tags"]) for e in lab]
    S = np.array([struct_of(e["tags"]) for e in lab])
    print(f"records {len(els)}  labeled {len(lab)}  24/7 {y.sum()}  limited {len(y) - y.sum()}  cells {len(set(cells))}")

    names = ["Always guess the base rate", "Simple rule: indoor means limited", "Logistic regression (tags)",
             "Text + tags model", "Boosted trees (tags)", "Final blend"]
    P = {n: np.zeros(len(y)) for n in names}
    for tr, te in GroupKFold(n_splits=min(10, len(set(cells)))).split(S, y, cells):
        base = y[tr].mean()
        P[names[0]][te] = base
        indoor_tr = np.array([lab[i]["tags"].get("indoor") == "yes" for i in tr])
        in_rate = y[tr][indoor_tr].mean() if indoor_tr.any() else base
        out_rate = y[tr][~indoor_tr].mean()
        P[names[1]][te] = [in_rate if lab[i]["tags"].get("indoor") == "yes" else out_rate for i in te]
        lr = LogisticRegression(max_iter=3000, C=1.0).fit(S[tr], y[tr])
        P[names[2]][te] = lr.predict_proba(S[te])[:, 1]
        vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), min_df=5, max_features=40000, sublinear_tf=True)
        Xtr = hstack([vec.fit_transform([texts[i] for i in tr]), csr_matrix(S[tr])]).tocsr()
        Xte = hstack([vec.transform([texts[i] for i in te]), csr_matrix(S[te])]).tocsr()
        tx = LogisticRegression(max_iter=3000, C=2.0).fit(Xtr, y[tr])
        P[names[3]][te] = tx.predict_proba(Xte)[:, 1]
        gb = HistGradientBoostingClassifier(max_depth=4, learning_rate=0.05, max_iter=250, l2_regularization=1.0, random_state=0).fit(S[tr], y[tr])
        P[names[4]][te] = gb.predict_proba(S[te])[:, 1]
        P[names[5]][te] = (P[names[3]][te] + P[names[4]][te]) / 2

    results = [evaluate(n, y, P[n]) for n in names]
    for r in results:
        print(r)

    # Final models trained on every labeled record, for scoring unlabeled devices.
    vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), min_df=5, max_features=40000, sublinear_tf=True)
    X = hstack([vec.fit_transform(texts), csr_matrix(S)]).tocsr()
    tx = LogisticRegression(max_iter=3000, C=2.0).fit(X, y)
    gb = HistGradientBoostingClassifier(max_depth=4, learning_rate=0.05, max_iter=250, l2_regularization=1.0, random_state=0).fit(S, y)

    def predict(items):
        if not items:
            return np.array([])
        Sx = np.array([struct_of(e["tags"]) for e in items])
        Xx = hstack([vec.transform([text_of(e["tags"]) for e in items]), csr_matrix(Sx)]).tocsr()
        return (tx.predict_proba(Xx)[:, 1] + gb.predict_proba(Sx)[:, 1]) / 2

    held = {e["id"]: float(p) for e, p in zip(lab, P["Final blend"])}
    by_country = {}
    for e, yy in zip(lab, y):
        c = region(e["lat"], e["lon"])
        a = by_country.setdefault(c, [0, 0])
        a[0] += 1
        a[1] += int(yy)

    os.makedirs(OUT, exist_ok=True)
    areas = {}
    for key, title in [("zrh", "Zurich"), ("cph", "Copenhagen"), ("inland", "Inland Empire, California")]:
        path = os.path.join(folder, f"area_{key}.json")
        if not os.path.exists(path):
            continue
        items = json.load(open(path, encoding="utf-8"))
        pred = predict(items)
        rows = []
        for e, p in zip(items, pred):
            t = e.get("tags", {})
            h = t.get("opening_hours", "").strip()
            # For labeled devices use the held-out prediction, so the site never shows a memorised answer.
            q = held.get(e["id"], float(p))
            rows.append({"id": e["id"], "lat": round(e["lat"], 6), "lon": round(e["lon"], 6),
                         "hours": h[:60], "p247": round(q, 3),
                         "where": LEAK.sub("", str(t.get("defibrillator:location", t.get("description", ""))))[:90].strip(),
                         "indoor": t.get("indoor", ""), "access": t.get("access", "")})
        areas[key] = {"title": title, "devices": rows}
        json.dump(areas[key], open(os.path.join(OUT, f"area_{key}.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        print("area", key, len(rows))

    dots = [[round(e["lat"], 2), round(e["lon"], 2), int(v)] for e, v in zip(lab, y)]
    step = max(1, len(dots) // 4000)
    json.dump({
        "records": len(els), "labeled": len(lab), "open247": int(y.sum()), "limited": int(len(y) - y.sum()),
        "cells": len(set(cells)), "results": results,
        "calibration": calibration(y, P["Final blend"]),
        "regions": sorted([{"region": k, "n": v[0], "share247": round(v[1] / v[0], 3)} for k, v in by_country.items()], key=lambda r: -r["n"]),
        "dots": dots[::step],
    }, open(os.path.join(OUT, "model.json"), "w", encoding="utf-8"), separators=(",", ":"))
    json.dump({str(k): v for k, v in held.items()}, open(os.path.join(folder, "heldout.predictions"), "w"))


def region(lat, lon):
    boxes = [("North America", 15, -170, 75, -50), ("South America", -60, -90, 15, -30), ("UK and Ireland", 49.9, -11, 61, 2),
             ("Switzerland and Austria", 45.8, 5.9, 49.0, 17.2), ("Germany", 47.2, 5.9, 55.1, 15.1), ("France", 41, -5, 49.9, 8.3),
             ("Benelux", 49.4, 2.5, 53.7, 7.3), ("Southern Europe", 35, -10, 45.8, 29), ("Nordics", 54.5, 4, 72, 32),
             ("Eastern Europe", 43, 15, 55, 45), ("Asia", -10, 45, 60, 150), ("Oceania", -50, 110, -5, 180)]
    for n, a, b, c, d in boxes:
        if a <= lat < c and b <= lon < d:
            return n
    return "Other"


if __name__ == "__main__":
    main(sys.argv[1])

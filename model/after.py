"""Exploratory, made after seeing the comparison: the chosen model by region and in the route simulation.

Every prediction comes from a model that never saw that record's 2-degree square.
Usage: python model/after.py <first-study data folder>
"""
import json, os, sys
import numpy as np
from sklearn.model_selection import GroupKFold
from common import load, labelled, y_of, best_threshold
from compare import Data, predict, block, score, ROOT, OUT
from confirm import region
from route import simulate


def main(folder):
    chosen = json.load(open(os.path.join(ROOT, "model", "choice.json")))["chosen"]
    pool = sorted(labelled(load(folder)), key=lambda e: e["id"])
    y = y_of(pool)
    groups = np.array([block(e) for e in pool])
    names = [chosen, "Indoor means limited (rule)"]
    P = {n: np.zeros(len(y)) for n in names}
    C = {n: np.zeros(len(y), dtype=bool) for n in names}
    for tr, te in GroupKFold(5).split(y, y, groups):
        d = Data([pool[i] for i in tr], y[tr], [pool[i] for i in te], groups[tr])
        for n in names:
            a, b = predict(n, d)
            P[n][te], C[n][te] = b, b >= best_threshold(y[tr], a)
        print("fold done", flush=True)
    where = np.array([region(e["lat"], e["lon"]) for e in pool])
    table = []
    for r in sorted(set(where), key=lambda r: -(where == r).sum()):
        m = where == r
        if m.sum() < 30 or len(set(y[m])) < 2:
            continue
        table.append({"region": r, "n": int(m.sum()), "model": score(y[m], P[names[0]][m], C[names[0]][m]), "rule": score(y[m], P[names[1]][m], C[names[1]][m])})
    clip = lambda v: float(min(.75, max(.03, v)))
    probs = {e["id"]: (clip(a), float(b)) for e, a, b in zip(pool, P[names[0]], P[names[1]])}
    route = simulate(pool, probs, float(y.mean()))
    json.dump({"model": chosen, "regions": table, "route": route}, open(os.path.join(OUT, "after.json"), "w"), indent=1)
    for t in table:
        print(t["region"], t["n"], "model", t["model"]["balanced_accuracy"], t["model"]["brier"], "rule", t["rule"]["balanced_accuracy"], t["rule"]["brier"])
    print(json.dumps(route, indent=1))


if __name__ == "__main__":
    main(sys.argv[1])

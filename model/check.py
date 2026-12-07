"""The "Check first" test. Read CHECK_PROTOCOL.md before this file.

Usage: python model/check.py <data folder>     (records (c) OpenStreetMap contributors, ODbL)
"""
import itertools, json, math, os, random, sys
from common import load, labelled, y_of, in_dev, cell_of, Model
from route import seconds, CAP, K, DEPTH

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAMES = ["Value of checking (ours)", "Most uncertain first", "Busiest spot first", "Random", "No checking"]
SEQS = {n: [s for d in range(1, DEPTH + 1) for s in itertools.permutations(range(n), d)] for n in range(1, K + 1)}


def prepare(home, pos):
    """The caller's nearest devices and, for every search order, when the helper would be back."""
    near = sorted(range(len(pos)), key=lambda i: seconds(home, pos[i]))[:K]
    orders = []
    for s in SEQS[len(near)]:
        t, here, back = 0.0, home, []
        for j in s:
            t += seconds(here, pos[near[j]])
            here = pos[near[j]]
            back.append(min(CAP, t + seconds(here, home)))
        orders.append((s, back))
    return near, orders


def best(orders, p):
    """(expected seconds, order) of the best search order for estimates p (one per near device)."""
    low, pick = CAP + 1, None
    for s, back in orders:
        alive, e = 1.0, 0.0
        for j, t in zip(s, back):
            e += alive * p[j] * t
            alive *= 1 - p[j]
        e += alive * CAP
        if e < low - 1e-9:
            low, pick = e, (s, back)
    return low, pick


def values(callers, p, n):
    """Total expected seconds saved, over these callers, by learning each device's answer."""
    out = [0.0] * n
    for near, orders in callers:
        local = [p[i] for i in near]
        now = best(orders, local)[0]
        for j, i in enumerate(near):
            hi = best(orders, local[:j] + [1.0] + local[j + 1:])[0]
            lo = best(orders, local[:j] + [0.0] + local[j + 1:])[0]
            out[i] += now - (p[i] * hi + (1 - p[i]) * lo)
    return out


def real(callers, p, truth, checked):
    got = []
    for near, orders in callers:
        s, back = best(orders, [truth[i] if i in checked else p[i] for i in near])[1]
        got.append(next((t for j, t in zip(s, back) if truth[near[j]]), CAP))
    return sum(got) / len(got)


def callers_for(pos, n, seed):
    r, out = random.Random(seed), []
    for _ in range(n):
        lat, lon = r.choice(pos)
        d, a = 400 * math.sqrt(r.random()), r.random() * 2 * math.pi
        home = (lat + d * math.sin(a) / 111_000, lon + d * math.cos(a) / (111_000 * math.cos(math.radians(lat))))
        out.append(prepare(home, pos))
    return out


def main(folder):
    lab = labelled(load(folder))
    dev, new = [e for e in lab if in_dev(e)], [e for e in lab if not in_dev(e)]
    model = Model("text").fit(dev, y_of(dev))
    cells = {}
    for e in new:
        cells.setdefault(cell_of(e), []).append(e)
    use = sorted((k for k, v in cells.items() if len(v) >= 20), key=lambda k: (-len(cells[k]), k))[:60]
    per = []
    for key in use:
        els = sorted(cells[key], key=lambda e: e["id"])
        if len(els) > 150:
            els = random.Random(21).sample(els, 150)
        pos = [(e["lat"], e["lon"]) for e in els]
        truth = [float(v) for v in y_of(els)]
        p = [min(.75, max(.03, float(v))) for v in model.predict(els)]
        choose, score = callers_for(pos, 200, 23), callers_for(pos, 200, 22)
        n, k = len(els), math.ceil(len(els) / 10)
        value = values(choose, p, n)
        busy = [0] * n
        for near, _ in choose:
            for i in near:
                busy[i] += 1
        top = lambda keyf: set(sorted(range(n), key=keyf)[:k])
        r = random.Random(24)
        row = [real(score, p, truth, top(lambda i: -value[i])),
               real(score, p, truth, top(lambda i: abs(p[i] - .5))),
               real(score, p, truth, top(lambda i: -busy[i])),
               sum(real(score, p, truth, set(r.sample(range(n), k))) for _ in range(10)) / 10,
               real(score, p, truth, set())]
        per.append(row)
        print(key, n, k, [round(x) for x in row], flush=True)

    mean = [sum(r[i] for r in per) / len(per) for i in range(len(NAMES))]

    def compare(other):
        diff = [r[other] - r[0] for r in per]
        r = random.Random(25)
        boot = sorted(sum(r.choice(diff) for _ in diff) / len(diff) for _ in range(2000))
        return {"against": NAMES[other], "saved_s": round(sum(diff) / len(diff), 1), "low": round(boot[50], 1), "high": round(boot[1949], 1)}

    comps = [compare(i) for i in range(1, 5)]
    out = {"cells": len(per), "rows": [{"way": n, "mean_s": round(m, 1)} for n, m in zip(NAMES, mean)], "comparisons": comps,
           "passed": all(c["low"] > 0 for c in comps if c["against"] in ("Random", "Busiest spot first"))}
    json.dump(out, open(os.path.join(ROOT, "site", "data", "check.json"), "w"), indent=1)
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main(sys.argv[1])

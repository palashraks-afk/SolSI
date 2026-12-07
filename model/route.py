"""Choose which AEDs to try, in which order, when you are not sure they can be reached.

This is a SIMULATION. Assumptions (change them and the numbers change):
  - at night a "24/7" device can be taken and a limited-hours device cannot;
  - a runner covers 2.5 m/s over a path 1.3 times the straight line;
  - if nothing is obtained within 12 minutes, the attempt counts as 12 minutes;
  - the caller's position is random within about 400 m of a mapped device.
"""
import itertools, math, random
from common import cell_of

SPEED, DETOUR, CAP, K, DEPTH = 2.5, 1.3, 720.0, 6, 3


def seconds(a, b):
    dx = (a[0] - b[0]) * 111_000
    dy = (a[1] - b[1]) * 111_000 * math.cos(math.radians(a[0]))
    return math.hypot(dx, dy) * DETOUR / SPEED


def outcomes(home, seq):
    """[(time back at the patient, probability this is the first success)] for one runner."""
    t, here, alive, out = 0.0, home, 1.0, []
    for d in seq:
        t += seconds(here, d["pos"])
        here = d["pos"]
        out.append((t + seconds(here, home), alive * d["p"]))
        alive *= 1 - d["p"]
    return out


def expected(runners):
    """Expected time until the first runner is back with a device (capped)."""
    times = sorted({min(t, CAP) for o in runners for t, _ in o} | {CAP})
    total, prev = 0.0, 0.0
    for t in times:
        alive = 1.0
        for o in runners:
            alive *= 1 - sum(p for tt, p in o if tt <= prev)
        total += alive * (t - prev)
        prev = t
    return total


def plan(home, devices, helpers):
    near = sorted(devices, key=lambda d: seconds(home, d["pos"]))[:K]
    seqs = [s for n in range(1, DEPTH + 1) for s in itertools.permutations(range(len(near)), n)]
    outs = {s: outcomes(home, [near[i] for i in s]) for s in seqs}
    if helpers == 1:
        best = min(seqs, key=lambda s: expected([outs[s]]))
        return [[near[i] for i in best]]
    short = sorted(seqs, key=lambda s: expected([outs[s]]))[:40]
    pairs = [(a, b) for a in short for b in seqs if not set(a) & set(b)]
    if not pairs:
        return [[near[i] for i in short[0]]]
    a, b = min(pairs, key=lambda ab: expected([outs[ab[0]], outs[ab[1]]]))
    return [[near[i] for i in a], [near[i] for i in b]]


def actual(home, routes):
    """Time with the true state revealed on arrival."""
    best = CAP
    for seq in routes:
        t, here = 0.0, home
        for d in seq:
            t += seconds(here, d["pos"])
            here = d["pos"]
            if d["truth"]:
                best = min(best, t + seconds(here, home))
                break
    return best


def simulate(records, probs, base, trials=3000):
    """records: labelled devices; probs: id -> (model probability, rule probability)."""
    grid = {}
    for e in records:
        grid.setdefault((round(e["lat"], 1), round(e["lon"], 1)), []).append(e)
    dense = [v for v in grid.values() if len(v) >= 20]
    rng = random.Random(7)
    names = ["Nearest first, one helper", "Planner with the simple rule", "Planner with our model",
             "Both helpers to nearest", "Two split helpers, our model", "Perfect knowledge, one helper"]
    got, where = {n: [] for n in names}, []
    clip = lambda p: min(.97, max(.03, p))
    for _ in range(trials):
        cell = rng.choice(dense)
        c = rng.choice(cell)
        home = (c["lat"] + rng.uniform(-.0036, .0036), c["lon"] + rng.uniform(-.0052, .0052))
        near = sorted(cell, key=lambda e: seconds(home, (e["lat"], e["lon"])))[:K]
        mk = lambda f: [{"pos": (e["lat"], e["lon"]), "p": f(e), "truth": e["tags"]["opening_hours"].strip() == "24/7"} for e in near]
        model, rule = mk(lambda e: clip(probs[e["id"]][0])), mk(lambda e: clip(probs[e["id"]][1]))
        truth = mk(lambda e: 1.0 if e["tags"]["opening_hours"].strip() == "24/7" else 0.0)
        usual = sorted(model, key=lambda d: seconds(home, d["pos"]))[:DEPTH]
        got[names[0]].append(actual(home, [usual]))
        got[names[1]].append(actual(home, plan(home, rule, 1)))
        got[names[2]].append(actual(home, plan(home, model, 1)))
        got[names[3]].append(actual(home, [usual, usual]))
        got[names[4]].append(actual(home, plan(home, model, 2)))
        got[names[5]].append(actual(home, plan(home, truth, 1)))
        where.append(cell_of(c))
    rows = [{"policy": n, "mean_s": round(sum(v) / len(v)), "within5": round(sum(x <= 300 for x in v) / len(v), 3),
             "failed": round(sum(x >= CAP for x in v) / len(v), 3)} for n, v in got.items()]

    def compare(a, b):
        """Seconds saved by b over a, with a 95% interval resampling whole map cells."""
        by = {}
        for x, y, w in zip(got[a], got[b], where):
            by.setdefault(w, []).append(x - y)
        keys, r, means = list(by), random.Random(3), []
        for _ in range(2000):
            tot = n = 0
            for _k in keys:
                v = by[r.choice(keys)]
                tot += sum(v); n += len(v)
            means.append(tot / n)
        means.sort()
        diff = sum(x - y for x, y in zip(got[a], got[b])) / len(got[a])
        return {"a": a, "b": b, "saved_s": round(diff, 1), "low": round(means[50], 1), "high": round(means[1949], 1)}
    h3 = compare(names[1], names[2])
    h3["passed"] = bool(h3["low"] > 0)
    return {"trials": trials, "places": len(dense), "rows": rows, "h3": h3,
            "differences": [compare(names[0], names[2]), compare(names[3], names[4])],
            "assumptions": {"speed_mps": SPEED, "detour": DETOUR, "cap_s": CAP}}

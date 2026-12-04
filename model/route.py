"""Choose which AEDs to try, in which order, when you are not sure they can be reached,
and compare that against walking to the nearest one.

This is a SIMULATION. Assumptions (change them and the numbers change):
  - at night a "24/7" device can be taken and a limited-hours device cannot;
  - a runner covers 2.5 m/s over a path 1.3 times the straight line;
  - if nothing is obtained within 12 minutes, the attempt counts as 12 minutes;
  - the caller's position is random within about 400 m of a mapped device.

Usage: python model/route.py <folder with downloaded files and heldout.predictions>
"""
import itertools, json, math, os, random, sys
from train import load, ROOT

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
    a, b = min(pairs, key=lambda ab: expected([outs[ab[0]], outs[ab[1]]]))
    return [[near[i] for i in a], [near[i] for i in b]]


def actual(home, routes):
    """Time with the true open/closed state revealed on arrival."""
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


def nearest_routes(home, devices, helpers):
    near = sorted(devices, key=lambda d: seconds(home, d["pos"]))
    if helpers == 1:
        return [near[:DEPTH]]
    return [near[:DEPTH], near[:DEPTH]]          # both helpers follow the usual "go to the nearest"


def main(folder, trials=1500):
    held = {int(k): v for k, v in json.load(open(os.path.join(folder, "heldout.predictions"))).items()}
    lab = [e for e in load(folder) if e["id"] in held]
    base = sum(e["tags"]["opening_hours"].strip() == "24/7" for e in lab) / len(lab)
    # Only dense places, where there is a real choice between devices.
    grid = {}
    for e in lab:
        grid.setdefault((round(e["lat"], 1), round(e["lon"], 1)), []).append(e)
    dense = [v for v in grid.values() if len(v) >= 25]
    rng = random.Random(7)
    names = ["Nearest first, one helper", "Nearest first, indoor rule", "Fastest Reach, one helper",
             "Both helpers to nearest", "Fastest Reach, two helpers split", "Perfect knowledge, one helper"]
    got = {n: [] for n in names}
    for _ in range(trials):
        cell = rng.choice(dense)
        c = rng.choice(cell)
        home = (c["lat"] + rng.uniform(-.0036, .0036), c["lon"] + rng.uniform(-.0052, .0052))
        near = sorted(cell, key=lambda e: seconds(home, (e["lat"], e["lon"])))[:K]
        mk = lambda p: [{"pos": (e["lat"], e["lon"]), "p": p(e), "truth": e["tags"]["opening_hours"].strip() == "24/7"} for e in near]
        model = mk(lambda e: min(.97, max(.03, held[e["id"]])))
        rule = mk(lambda e: .15 if e["tags"].get("indoor") == "yes" else min(.97, base + .1))
        truth = mk(lambda e: 1.0 if e["tags"]["opening_hours"].strip() == "24/7" else 0.0)
        got[names[0]].append(actual(home, nearest_routes(home, model, 1)))
        got[names[1]].append(actual(home, plan(home, rule, 1)))
        got[names[2]].append(actual(home, plan(home, model, 1)))
        got[names[3]].append(actual(home, nearest_routes(home, model, 2)))
        got[names[4]].append(actual(home, plan(home, model, 2)))
        got[names[5]].append(actual(home, plan(home, truth, 1)))
    rows = []
    for n in names:
        v = got[n]
        rows.append({"policy": n, "mean_s": round(sum(v) / len(v)), "within5": round(sum(x <= 300 for x in v) / len(v), 3),
                     "failed": round(sum(x >= CAP for x in v) / len(v), 3)})
        print(rows[-1])
    # paired bootstrap on the headline difference
    def ci(a, b):
        d = [x - y for x, y in zip(got[a], got[b])]
        r = random.Random(3)
        means = sorted(sum(r.choice(d) for _ in d) / len(d) for _ in range(600))
        return {"a": a, "b": b, "saved_s": round(sum(d) / len(d), 1), "low": round(means[15], 1), "high": round(means[584], 1)}
    diffs = [ci(names[0], names[2]), ci(names[1], names[2]), ci(names[3], names[4])]
    print(diffs)
    json.dump({"trials": trials, "dense_places": len(dense), "rows": rows, "differences": diffs,
               "assumptions": {"speed_mps": SPEED, "detour": DETOUR, "cap_s": CAP}},
              open(os.path.join(ROOT, "site", "data", "route.json"), "w"), separators=(",", ":"))


if __name__ == "__main__":
    main(sys.argv[1])

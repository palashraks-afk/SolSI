"""Compare many models. Read COMPARE_PROTOCOL.md first.

Usage: python model/compare.py <first-study data folder> <new world data folder> choose
       python model/compare.py <first-study data folder> <new world data folder> confirm
"""
import json, math, os, random, sys, time
import numpy as np
from scipy.sparse import hstack, csr_matrix
from sklearn.decomposition import TruncatedSVD
from sklearn.ensemble import ExtraTreesClassifier, HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score, brier_score_loss, roc_auc_score
from sklearn.model_selection import GroupKFold
from sklearn.naive_bayes import ComplementNB
from sklearn.neighbors import BallTree
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier
from common import load, labelled, y_of, in_dev, cell_of, text_of, struct_of, Model, best_threshold

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "site", "data")
EARTH = 6_371_000
# Ordered from simplest to most involved, which settles near-ties.
NAMES = ["Flat guess", "Indoor means limited (rule)", "Nearby devices only", "Logistic: tags", "Naive Bayes: words",
         "Logistic: tags and words", "Logistic: tags, words, place", "Random forest", "Extra trees", "Gradient boosting",
         "XGBoost: tags and place", "XGBoost: tags, words, place", "Neural network", "Average of the three best"]
FIRST = "First study model (five cities only)"


def places(train, ytrain, els, own=False):
    """What nearby training records list. With own=True the record itself (the first hit) is skipped."""
    tree = BallTree(np.radians([[e["lat"], e["lon"]] for e in train]), metric="haversine")
    at = np.radians([[e["lat"], e["lon"]] for e in els])
    ids = np.array([e["id"] for e in train])
    dist, idx = tree.query(at, k=51)
    base = float(ytrain.mean())
    rows = []
    for row, e in enumerate(els):
        keep = ids[idx[row]] != e["id"]
        d, j = dist[row][keep][:50] * EARTH, idx[row][keep][:50]
        f = []
        for k in (1, 5, 15, 50):
            f.append(float(ytrain[j[:k]].mean()))
        for radius in (250, 1000, 5000):
            near = ytrain[j[d <= radius]]
            f += [float((near.sum() + base * 3) / (len(near) + 3)), math.log1p(len(near))]
        f += [math.log1p(float(d[0])), math.log1p(float(d[14])), e["lat"], e["lon"]]
        rows.append(f)
    return np.array(rows, dtype=np.float32)


class Data:
    """Every kind of input, built from the training records only."""
    def __init__(self, train, ytrain, test, inner_groups):
        self.S, self.Se = (np.array([struct_of(e["tags"]) for e in x], dtype=np.float32) for x in (train, test))
        vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), min_df=5, max_features=40000, sublinear_tf=True)
        self.T = vec.fit_transform([text_of(e["tags"]) for e in train])
        self.Te = vec.transform([text_of(e["tags"]) for e in test])
        svd = TruncatedSVD(64, random_state=0)
        self.V, self.Ve = svd.fit_transform(self.T).astype(np.float32), svd.transform(self.Te).astype(np.float32)
        # Training rows get neighbour features from other folds, so no record helps to describe itself or its square.
        self.P = np.zeros((len(train), 14), dtype=np.float32)
        for a, b in GroupKFold(5).split(ytrain, ytrain, inner_groups):
            self.P[b] = places([train[i] for i in a], ytrain[a], [train[i] for i in b])
        self.Pe = places(train, ytrain, test)
        self.train, self.test, self.y = train, test, ytrain


def predict(name, d):
    """(probabilities on the training rows, probabilities on the test rows)."""
    y = d.y
    both = lambda m, a, b: (m.fit(a, y).predict_proba(a)[:, 1], m.predict_proba(b)[:, 1])
    if name == "Flat guess":
        return np.full(len(y), y.mean()), np.full(len(d.test), y.mean())
    if name == "Indoor means limited (rule)":
        ins = np.array([e["tags"].get("indoor") == "yes" for e in d.train])
        a, b = y[ins].mean(), y[~ins].mean()
        return np.where(ins, a, b), np.array([a if e["tags"].get("indoor") == "yes" else b for e in d.test])
    if name == "Nearby devices only":
        return d.P[:, 4].astype(float), d.Pe[:, 4].astype(float)   # smoothed share within 250 m
    if name == "Logistic: tags":
        return both(LogisticRegression(max_iter=3000), d.S, d.Se)
    if name == "Naive Bayes: words":
        return both(ComplementNB(alpha=.5), d.T, d.Te)
    sparse = lambda *extra: (hstack([d.T] + [csr_matrix(a) for a in extra[0]]).tocsr(), hstack([d.Te] + [csr_matrix(a) for a in extra[1]]).tocsr())
    if name == "Logistic: tags and words":
        return both(LogisticRegression(max_iter=4000, C=2.0), *sparse([d.S], [d.Se]))
    scale = StandardScaler().fit(d.P)
    if name == "Logistic: tags, words, place":
        return both(LogisticRegression(max_iter=4000, C=1.0), *sparse([d.S, scale.transform(d.P)], [d.Se, scale.transform(d.Pe)]))
    tags_place = np.hstack([d.S, d.P]), np.hstack([d.Se, d.Pe])
    everything = np.hstack([d.S, d.V, d.P]), np.hstack([d.Se, d.Ve, d.Pe])
    if name == "Random forest":
        return both(RandomForestClassifier(300, min_samples_leaf=5, n_jobs=-1, random_state=0), *everything)
    if name == "Extra trees":
        return both(ExtraTreesClassifier(300, min_samples_leaf=5, n_jobs=-1, random_state=0), *everything)
    if name == "Gradient boosting":
        return both(HistGradientBoostingClassifier(max_depth=6, learning_rate=.05, max_iter=300, l2_regularization=1.0, random_state=0), *everything)
    xgb = lambda: XGBClassifier(n_estimators=500, max_depth=6, learning_rate=.03, subsample=.8, colsample_bytree=.7, reg_lambda=2.0, min_child_weight=5, n_jobs=-1, random_state=0)
    if name == "XGBoost: tags and place":
        return both(xgb(), *tags_place)
    if name == "XGBoost: tags, words, place":
        return both(xgb(), *everything)
    if name == "Neural network":
        sc = StandardScaler().fit(everything[0])
        net = MLPClassifier((64, 32), alpha=1e-2, batch_size=256, max_iter=60, early_stopping=True, random_state=0)
        return both(net, sc.transform(everything[0]), sc.transform(everything[1]))
    raise ValueError(name)


def block(e):
    return f"{math.floor(e['lat'] / 2)}_{math.floor(e['lon'] / 2)}"


def score(y, p, call):
    return {"brier": round(float(brier_score_loss(y, p)), 4), "balanced_accuracy": round(float(balanced_accuracy_score(y, call)), 4),
            "auc": round(float(roc_auc_score(y, p)), 4) if len(set(np.round(p, 9))) > 1 else .5}


def choose(pool):
    y = y_of(pool)
    groups = np.array([block(e) for e in pool])
    base = NAMES[:-1]
    P = {n: np.zeros(len(y)) for n in NAMES}
    C = {n: np.zeros(len(y), dtype=bool) for n in NAMES}
    for fold, (tr, te) in enumerate(GroupKFold(5).split(y, y, groups)):
        d = Data([pool[i] for i in tr], y[tr], [pool[i] for i in te], groups[tr])
        fitted = {}
        for n in base:
            t = time.time()
            fitted[n] = predict(n, d)
            a, b = fitted[n]
            P[n][te] = b
            C[n][te] = b >= best_threshold(y[tr], a)
            print(f"fold {fold} {n:32s} brier {brier_score_loss(y[te], b):.4f}  {time.time() - t:.0f}s", flush=True)
    order = sorted(base, key=lambda n: brier_score_loss(y, P[n]))
    top = order[:3]
    P[NAMES[-1]] = sum(P[n] for n in top) / 3
    C[NAMES[-1]] = P[NAMES[-1]] >= best_threshold(y, P[NAMES[-1]])
    rows = [{"model": n, **score(y, P[n], C[n])} for n in NAMES]
    low = min(r["brier"] for r in rows)
    chosen = next(r["model"] for r in rows if r["brier"] <= low + .002)
    result = {"records": len(pool), "share247": round(float(y.mean()), 4), "rows": rows, "top_three": top, "chosen": chosen,
              "cutoffs": {n: best_threshold(y, P[n]) for n in NAMES}}
    json.dump(result, open(os.path.join(ROOT, "model", "choice.json"), "w"), indent=1)
    print(json.dumps(result, indent=1))


def confirm(pool, fresh, first_dev):
    choice = json.load(open(os.path.join(ROOT, "model", "choice.json")))
    y, yf = y_of(pool), y_of(fresh)
    d = Data(pool, y, fresh, np.array([block(e) for e in pool]))
    P, C = {}, {}
    for n in NAMES[:-1]:
        P[n] = predict(n, d)[1]
        C[n] = P[n] >= choice["cutoffs"][n]
        print("fitted", n, flush=True)
    P[NAMES[-1]] = sum(P[n] for n in choice["top_three"]) / 3
    C[NAMES[-1]] = P[NAMES[-1]] >= choice["cutoffs"][NAMES[-1]]
    yd = y_of(first_dev)
    old = Model("text").fit(first_dev, yd)
    P[FIRST] = old.predict(fresh)
    C[FIRST] = P[FIRST] >= best_threshold(yd, old.predict(first_dev))

    chosen = choice["chosen"]
    squares = {}
    for i, e in enumerate(fresh):
        squares.setdefault(cell_of(e), []).append(i)

    def interval(other):
        gain = (P[other] - yf) ** 2 - (P[chosen] - yf) ** 2
        sums = np.array([[gain[v].sum(), len(v)] for v in squares.values()])
        r = np.random.default_rng(31)
        draws = r.integers(0, len(sums), (2000, len(sums)))
        means = np.sort(sums[draws, 0].sum(1) / sums[draws, 1].sum(1))
        return {"against": other, "brier_gain": round(float(gain.mean()), 4), "low": round(float(means[50]), 4), "high": round(float(means[1949]), 4)}

    us = np.array([24 <= e["lat"] <= 72 and -170 <= e["lon"] <= -52 for e in fresh])
    rows = []
    for n in NAMES + [FIRST]:
        row = {"model": n, **score(yf, P[n], C[n])}
        if us.sum() > 30 and len(set(yf[us])) > 1:
            row["us"] = score(yf[us], P[n][us], C[n][us])
        rows.append(row)
    comps = [interval(n) for n in ("Flat guess", "Indoor means limited (rule)", FIRST, "Logistic: tags and words")]
    bins = []
    p = P[chosen]
    for i in range(10):
        m = (p >= i / 10) & (p < (i + 1) / 10 if i < 9 else p <= 1)
        if m.sum():
            bins.append({"predicted": round(float(p[m].mean()), 3), "actual": round(float(yf[m].mean()), 3), "n": int(m.sum())})
    out = {"seen": len(pool), "fresh": len(fresh), "fresh_squares": len(squares), "fresh_share247": round(float(yf.mean()), 4), "fresh_us": int(us.sum()),
           "chosen": chosen, "choosing": choice["rows"], "confirm": rows, "comparisons": comps, "calibration": bins,
           "passed": all(c["low"] > 0 for c in comps[:2])}
    json.dump(out, open(os.path.join(OUT, "compare.json"), "w"), indent=1)
    print(json.dumps(out, indent=1))


def main(old_folder, new_folder, step):
    key = lambda e: e["id"]
    pool = sorted(labelled(load(old_folder)), key=key)
    if step == "choose":
        return choose(pool)
    seen = {e["id"] for e in load(old_folder)}
    fresh = sorted((e for e in labelled(load(new_folder, "aed_*.json")) if e["id"] not in seen), key=key)
    confirm(pool, fresh, [e for e in pool if in_dev(e)])


if __name__ == "__main__":
    main(*sys.argv[1:4])

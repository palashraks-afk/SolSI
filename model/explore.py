"""Checks run AFTER the pre-written tests had reported. Exploratory: they cannot change a pass or a fail.

1. Is each pre-written result still good against a guess that ignores the device entirely?
2. If the model learns from every region but one, how does it do in the region it never saw?

Usage: python model/explore.py <data folder>
"""
import json, os, sys
import numpy as np
from sklearn.metrics import balanced_accuracy_score, brier_score_loss, roc_auc_score
from common import load, labelled, y_of, in_dev, Rule, Model, best_threshold
from confirm import region

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "site", "data")


def main(folder):
    lab = labelled(load(folder))
    y = y_of(lab)
    dev = np.array([in_dev(e) for e in lab])
    yd, yn = y[dev], y[~dev]
    new = [e for e, d in zip(lab, dev) if not d]
    blind = np.array([not e["tags"].get("indoor") for e in new])
    guess = float(yd.mean())
    noskill = {"guess": round(guess, 3),
               "brier_all": round(float(np.mean((yn - guess) ** 2)), 4),
               "brier_blind": round(float(np.mean((yn[blind] - guess) ** 2)), 4),
               "share247_blind": round(float(yn[blind].mean()), 3)}
    print("no-skill", noskill, flush=True)

    regions = np.array([region(e["lat"], e["lon"]) for e in lab])
    rows = []
    for name in sorted(set(regions), key=lambda r: -(regions == r).sum()):
        test = regions == name
        train = [e for e, t in zip(lab, test) if not t]
        held = [e for e, t in zip(lab, test) if t]
        yt, yh = y[~test], y[test]
        row = {"region": str(name), "n": int(test.sum()), "share247": round(float(yh.mean()), 3)}
        for key, m in (("rule", Rule().fit(train, yt)), ("model", Model("text").fit(train, yt))):
            cut = best_threshold(yt, m.predict(train))
            p = m.predict(held)
            row[key] = round(float(balanced_accuracy_score(yh, p >= cut)), 3)
            row[key + "_auc"] = round(float(roc_auc_score(yh, p)), 3)
            row[key + "_brier"] = round(float(brier_score_loss(yh, p)), 4)
        rows.append(row)
        print(row, flush=True)
    weight = np.array([r["n"] for r in rows], dtype=float)
    pooled = {k: round(float(np.average([r[k] for r in rows], weights=weight)), 3)
              for k in ("rule", "model", "rule_auc", "model_auc", "rule_brier", "model_brier")}
    summary = {"noskill": noskill, "leave_region_out": rows, "weighted": pooled,
               "wins": sum(r["model"] > r["rule"] for r in rows), "regions": len(rows)}
    print("weighted", pooled, "model ahead in", summary["wins"], "of", len(rows))
    json.dump(summary, open(os.path.join(OUT, "explore.json"), "w", encoding="utf-8"), separators=(",", ":"))


if __name__ == "__main__":
    main(sys.argv[1])

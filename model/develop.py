"""Choose the model using the development cities only. Usage: python model/develop.py <data folder>"""
import sys
import numpy as np
from sklearn.metrics import balanced_accuracy_score, brier_score_loss, roc_auc_score
from common import load, labelled, y_of, in_dev, cell_of, Rule, Model, cross_predict

if __name__ == "__main__":
    els = [e for e in labelled(load(sys.argv[1])) if in_dev(e)]
    y = y_of(els)
    groups = np.array([f"{e['lat']:.2f}_{e['lon']:.1f}" for e in els])   # neighbourhood-sized blocks
    print("development records", len(els), "blocks", len(set(groups)))
    for name, make in [("rule", Rule)] + [(k, lambda k=k: Model(k)) for k in ("logistic", "text", "trees", "blend")]:
        p, call = cross_predict(make, els, y, groups)
        print(f"{name:9s} balanced {balanced_accuracy_score(y, call):.3f}  auc {roc_auc_score(y, p):.3f}  brier {brier_score_loss(y, p):.3f}")

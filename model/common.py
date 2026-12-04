"""Shared data handling and models. Device records (c) OpenStreetMap contributors, ODbL."""
import glob, json, math, os, re
import numpy as np
from scipy.sparse import hstack, csr_matrix
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupKFold

# The first-round city boxes: everything inside them is the development set.
DEV_BOXES = [(51.40, -0.30, 51.62, 0.05), (52.42, 13.25, 52.60, 13.55), (52.30, 4.75, 52.43, 5.02),
             (47.30, 8.40, 47.45, 8.65), (55.62, 12.48, 55.72, 12.64)]

TEXT_KEYS = ["defibrillator:location", "defibrillator:location:de", "defibrillator:location:en", "defibrillator:location:fr",
             "defibrillator:location:nl", "description", "description:en", "name", "operator", "location", "note"]
CAT = ["indoor", "access", "operator:type", "defibrillator:cabinet", "locked", "wheelchair", "emergency:phone", "defibrillator:code"]
LEAK = re.compile(r"24\s*/\s*7|24\s*h|24 ?hours?|rund um die uhr|d[øo]gn|jour et nuit|h24|opening|[öo]ffnungs|horaire|ouvert|uren|"
                  r"\b(mo|tu|we|th|fr|sa|su)\b|\d{1,2}\s*[:.h]\s*\d{2}", re.I)
# Words about where a device sits, in the languages common in the data.
INSIDE = re.compile(r"reception|r[ée]ception|empfang|accueil|receptie|foyer|lobby|lounge|inside|innen|int[ée]rieur|binnen|"
                    r"floor|stock|[ée]tage|verdieping|plan\b|office|b[üu]ro|bureau|kantoor|kasse|counter|schalter|guichet|balie|"
                    r"corridor|flur|couloir|gang|hall|staff|secretar|sekretariat|klass|school|schule|[ée]cole|gym|turnhalle|shop|store|laden|magasin|winkel", re.I)
OUTSIDE = re.compile(r"outside|outdoor|exterior|external|au[ßs]+en|dehors|ext[ée]rieur|buiten|udvendig|fassade|fa[çc]ade|gevel|facade|"
                     r"wall of|phone ?box|telephone box|telefon|bus ?stop|haltestelle|car ?park|parking|street|strasse|stra[ßs]e|rue\b|gate|zaun", re.I)


def load(folder, pattern="*.json"):
    seen = {}
    for path in glob.glob(os.path.join(folder, pattern)):
        for el in json.load(open(path, encoding="utf-8")):
            if el.get("type") == "node" and el.get("tags", {}).get("emergency") == "defibrillator":
                old = seen.get(el["id"])
                if old is None or len(el["tags"]) > len(old["tags"]):
                    seen[el["id"]] = el
    return list(seen.values())


def labelled(els):
    return [e for e in els if e["tags"].get("opening_hours", "").strip()]


def y_of(els):
    return np.array([e["tags"]["opening_hours"].strip() == "24/7" for e in els], dtype=int)


def cell_of(e):
    return f"{math.floor(e['lat'])}_{math.floor(e['lon'])}"


def in_dev(e):
    return any(a <= e["lat"] <= c and b <= e["lon"] <= d for a, b, c, d in DEV_BOXES)


def text_of(tags):
    return LEAK.sub(" ", " ".join(str(tags.get(k, "")) for k in TEXT_KEYS)).lower()


def struct_of(tags):
    row = []
    for k in CAT:
        v = str(tags.get(k, "")).lower()
        row += [float(v == "yes"), float(v == "no"), float(v not in ("", "yes", "no")), float(v == "")]
    access = str(tags.get("access", "")).lower()
    t = text_of(tags)
    row += [float(access in ("public", "permissive", "yes")), float(access in ("private", "customers", "permit")),
            float("level" in tags), float(str(tags.get("level", "0")) not in ("0", "")), float("phone" in tags or "contact:phone" in tags),
            float(len(t.split())), float(len(INSIDE.findall(t))), float(len(OUTSIDE.findall(t)))]
    return row


class Rule:
    """'Indoor means limited hours', with the rates learned from the training places."""
    name = "Simple rule: indoor means limited"

    def fit(self, els, y):
        ins = np.array([e["tags"].get("indoor") == "yes" for e in els])
        self.inside = y[ins].mean() if ins.any() else y.mean()
        self.other = y[~ins].mean() if (~ins).any() else y.mean()
        return self

    def predict(self, els):
        return np.array([self.inside if e["tags"].get("indoor") == "yes" else self.other for e in els])


class Model:
    """kind: 'logistic', 'text', 'trees' or 'blend'."""
    def __init__(self, kind):
        self.kind = kind

    def _x(self, els, fit=False):
        S = np.array([struct_of(e["tags"]) for e in els])
        texts = [text_of(e["tags"]) for e in els]
        if fit:
            self.vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), min_df=5, max_features=40000, sublinear_tf=True)
            T = self.vec.fit_transform(texts)
        else:
            T = self.vec.transform(texts)
        return S, hstack([T, csr_matrix(S)]).tocsr()

    def fit(self, els, y):
        S, X = self._x(els, fit=True)
        if self.kind == "logistic":
            self.lr = LogisticRegression(max_iter=4000).fit(S, y)
        if self.kind in ("text", "blend"):
            self.tx = LogisticRegression(max_iter=4000, C=2.0).fit(X, y)
        if self.kind in ("trees", "blend"):
            self.gb = HistGradientBoostingClassifier(max_depth=4, learning_rate=0.05, max_iter=250, l2_regularization=1.0, random_state=0).fit(S, y)
        return self

    def predict(self, els):
        if not els:
            return np.array([])
        S, X = self._x(els)
        if self.kind == "logistic":
            return self.lr.predict_proba(S)[:, 1]
        if self.kind == "text":
            return self.tx.predict_proba(X)[:, 1]
        if self.kind == "trees":
            return self.gb.predict_proba(S)[:, 1]
        return (self.tx.predict_proba(X)[:, 1] + self.gb.predict_proba(S)[:, 1]) / 2


def best_threshold(y, p):
    grid = np.linspace(.05, .95, 91)
    ys = y == 1
    ba = [((p[ys] >= t).mean() + (p[~ys] < t).mean()) / 2 for t in grid]
    return float(grid[int(np.argmax(ba))])


def cross_predict(make, els, y, groups, splits=10):
    """Held-out probabilities, and hard calls using a threshold chosen on each training part only."""
    p, call = np.zeros(len(y)), np.zeros(len(y), dtype=bool)
    for tr, te in GroupKFold(n_splits=min(splits, len(set(groups)))).split(y, y, groups):
        train = [els[i] for i in tr]
        m = make().fit(train, y[tr])
        t = best_threshold(y[tr], m.predict(train))
        p[te] = m.predict([els[i] for i in te])
        call[te] = p[te] >= t
    return p, call

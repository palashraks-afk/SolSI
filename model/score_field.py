"""Score precommitted AED predictions against a separate evening observation file."""

import argparse
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
import random


MODELS = ("flat", "indoor_rule", "model")
LABELS = {"yes": 1, "staff": 0, "locked": 0, "missing": 0}
UNSCORABLE = {"uncertain", "skipped"}
BOOTSTRAP_ROUNDS = 2000
MIN_CLUSTERS = 10


def index_rows(rows, label):
    if not isinstance(rows, list):
        raise ValueError(f"{label} must be a list")
    indexed = {}
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError(f"{label} rows must be objects")
        key = row.get("id")
        if not isinstance(key, str) or not key.strip() or key in indexed:
            raise ValueError(f"{label} IDs must be nonempty and unique")
        indexed[key] = row
    return indexed


def probability(value):
    return type(value) in (int, float) and 0 <= value <= 1


def nonempty_text(value):
    return isinstance(value, str) and bool(value.strip())


def metrics(pairs, threshold):
    n = len(pairs)
    positives = sum(y for y, _ in pairs)
    negatives = n - positives
    balanced_accuracy = None
    if positives and negatives:
        sensitivity = sum(y == 1 and p >= threshold for y, p in pairs) / positives
        specificity = sum(y == 0 and p < threshold for y, p in pairs) / negatives
        balanced_accuracy = (sensitivity + specificity) / 2

    bins = [[] for _ in range(5)]
    for y, p in pairs:
        bins[min(int(p * len(bins)), len(bins) - 1)].append((y, p))
    calibration = [
        {
            "lower": i / 5,
            "upper": (i + 1) / 5,
            "n": len(values),
            "mean_prediction": sum(p for _, p in values) / len(values),
            "observed_fraction": sum(y for y, _ in values) / len(values),
        }
        for i, values in enumerate(bins)
        if values
    ]
    return {
        "brier": sum((p - y) ** 2 for y, p in pairs) / n if n else None,
        "balanced_accuracy": balanced_accuracy,
        "calibration": calibration,
    }


def paired_brier(rows, baseline):
    blocks = defaultdict(list)
    for cluster, y, scores in rows:
        blocks[cluster].append((scores[baseline] - y) ** 2 - (scores["model"] - y) ** 2)
    totals = [(sum(block), len(block)) for _, block in sorted(blocks.items())]
    interval = gain = None
    if totals:
        gain = sum(total for total, _ in totals) / len(rows)
    if len(totals) >= MIN_CLUSTERS:
        rng = random.Random(20261206)
        samples = []
        for _ in range(BOOTSTRAP_ROUNDS):
            selected = rng.choices(totals, k=len(totals))
            samples.append(sum(total for total, _ in selected) / sum(n for _, n in selected))
        samples.sort()
        interval = [samples[49], samples[1949]]
    return {"gain": gain, "interval_95": interval}


def score(predictions, observations, digest):
    if not isinstance(predictions, dict):
        raise ValueError("prediction file must be an object")
    snapshot = predictions.get("prediction_version")
    thresholds = predictions.get("thresholds")
    if not nonempty_text(snapshot) or not isinstance(thresholds, dict) or set(thresholds) != set(MODELS):
        raise ValueError("predictions require a version and thresholds for all three methods")
    if not all(probability(threshold) for threshold in thresholds.values()):
        raise ValueError("thresholds must be between zero and one")
    planned = index_rows(predictions.get("sites"), "prediction")
    observed = index_rows(observations, "observation")
    if observed.keys() - planned.keys():
        raise ValueError("observation IDs must exist in the locked prediction file")

    counts, by_region, scored = Counter(), defaultdict(Counter), []
    for key, site in sorted(planned.items()):
        region, cluster, scores = site.get("region"), site.get("cluster"), site.get("scores")
        if not nonempty_text(region) or not nonempty_text(cluster) or not isinstance(scores, dict):
            raise ValueError("each prediction requires a region, cluster, and score object")
        if set(scores) != set(MODELS) or not all(probability(p) for p in scores.values()):
            raise ValueError("each site requires three probabilities between zero and one")
        if key in observed:
            status = observed[key].get("status")
            if not isinstance(status, str) or status not in LABELS.keys() | UNSCORABLE:
                raise ValueError("invalid observation status")
        else:
            status = "unrecorded"
        counts[status] += 1
        by_region[region][status] += 1
        if status in LABELS:
            scored.append(((region, cluster), LABELS[status], scores))

    return {
        "schema_version": 1,
        "evidence_type": "evening_field_observations",
        "prediction_version": snapshot,
        "prediction_sha256": digest,
        "status": "scored" if scored else "awaiting_scorable_observations",
        "counts": {
            "planned": len(planned),
            "scored": len(scored),
            "clusters_scored": len({cluster for cluster, _, _ in scored}),
            "outcomes": dict(counts),
        },
        "regions": [
            {"region": region, "planned": sum(group.values()), "scored": sum(group[s] for s in LABELS)}
            for region, group in sorted(by_region.items())
        ],
        "thresholds": thresholds,
        "metrics": {
            method: metrics([(y, scores[method]) for _, y, scores in scored], thresholds[method])
            for method in MODELS
        },
        "paired_brier_gain": {method: paired_brier(scored, method) for method in ("flat", "indoor_rule")},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("predictions", type=Path)
    parser.add_argument("observations", type=Path)
    parser.add_argument("--expected-sha256", required=True, help="Prediction file hash logged before observations")
    args = parser.parse_args()
    try:
        raw = args.predictions.read_bytes()
        digest = hashlib.sha256(raw).hexdigest()
        if digest != args.expected_sha256.lower():
            raise ValueError("prediction file does not match the precommitted SHA-256")
        observations = json.loads(args.observations.read_text(encoding="utf-8"))
        result = score(json.loads(raw), observations, digest)
    except (OSError, ValueError) as error:
        parser.exit(1, f"Field scoring failed: {error}\n")
    print(json.dumps(result, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()

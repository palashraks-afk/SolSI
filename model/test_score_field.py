import unittest

from model.score_field import MODELS, score


def plan(n=4):
    return {
        "prediction_version": "synthetic-test",
        "thresholds": dict.fromkeys(MODELS, 0.5),
        "sites": [
            {
                "id": f"site-{i}",
                "region": "Synthetic region",
                "cluster": f"block-{i}",
                "scores": {"flat": 0.5, "indoor_rule": 0.7, "model": 0.9 if i % 2 == 0 else 0.1},
            }
            for i in range(n)
        ],
    }


def observe(i, status):
    return {"id": f"site-{i}", "status": status}


class FieldScoreTests(unittest.TestCase):
    def test_paired_comparison_excludes_uncertain_and_unrecorded(self):
        result = score(plan(), [observe(0, "yes"), observe(1, "staff"), observe(2, "uncertain")], "test")
        self.assertEqual(result["counts"]["outcomes"], {"yes": 1, "staff": 1, "uncertain": 1, "unrecorded": 1})
        self.assertEqual(result["regions"][0]["scored"], 2)
        self.assertEqual(result["metrics"]["model"]["balanced_accuracy"], 1)
        self.assertAlmostEqual(result["metrics"]["model"]["brier"], 0.01)
        self.assertAlmostEqual(result["paired_brier_gain"]["flat"]["gain"], 0.24)
        self.assertIsNone(result["paired_brier_gain"]["flat"]["interval_95"])

    def test_cluster_interval_is_reproducible(self):
        predictions = plan(10)
        observations = [observe(i, "locked" if i % 2 else "yes") for i in range(10)]
        summary = score(predictions, observations, "test")
        swapped = {**predictions, "sites": predictions["sites"][::-1]}
        self.assertEqual(summary, score(swapped, observations[::-1], "test"))
        low, high = summary["paired_brier_gain"]["flat"]["interval_95"]
        self.assertAlmostEqual(low, 0.24)
        self.assertAlmostEqual(high, 0.24)

    def test_empty_and_single_outcome_are_explicit(self):
        result = score(plan(), [], "test")
        self.assertEqual(result["status"], "awaiting_scorable_observations")
        self.assertIsNone(result["metrics"]["model"]["brier"])
        result = score(plan(), [observe(1, "missing")], "test")
        self.assertIsNone(result["metrics"]["model"]["balanced_accuracy"])
        self.assertAlmostEqual(result["metrics"]["model"]["brier"], 0.01)

    def test_bad_manifest_or_observation_fails(self):
        for rows in ([observe(5, "yes")], [observe(0, "yes")] * 2, [observe(0, ["yes"])]):
            with self.subTest(rows=rows), self.assertRaises(ValueError):
                score(plan(), rows, "test")
        predictions = plan()
        predictions["sites"][0]["scores"]["model"] = float("nan")
        with self.assertRaises(ValueError):
            score(predictions, [], "test")


if __name__ == "__main__":
    unittest.main()

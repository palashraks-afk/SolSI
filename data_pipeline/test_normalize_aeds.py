from copy import deepcopy
import json
from pathlib import Path
import unittest

from data_pipeline.normalize_aeds import normalize


FIXTURES = Path(__file__).parent / "fixtures"


class NormalizeAedsTests(unittest.TestCase):
    def snapshot(self, source, payload=None):
        if payload is None:
            payload = json.loads((FIXTURES / f"{source}.json").read_text())
        return normalize(source, payload, "2026-12-06", "Synthetic test")

    def test_osm_preserves_provenance_but_excludes_conflicting_ids(self):
        result = self.snapshot("osm")
        self.assertEqual(result["schema_version"], 1)
        self.assertEqual(result["source"]["license"], "ODbL-1.0")
        point, center = result["devices"]
        self.assertEqual(point["id"], "osm:node/1")
        self.assertIsNone(point["opening_hours_raw"])
        self.assertEqual(point["access_state"], "unknown")
        self.assertEqual(center["id"], "osm:way/1")
        self.assertEqual(center["coordinate_kind"], "feature_center")
        self.assertEqual(center["opening_hours_raw"], "Mo-Fr 09:00-17:00")
        self.assertEqual(center["access_state"], "reported")
        self.assertEqual(result["coverage"], {
            "input_rows": 7,
            "accepted_records": 2,
            "missing_opening_hours": 1,
            "with_reported_access_evidence": 1,
            "exact_duplicate_rows": 1,
            "conflicting_source_ids": ["node/2"],
            "rejected_rows_by_reason": {"invalid_coordinates": 1},
            "skipped_non_aed_rows": 1,
        })

    def test_dcgis_keeps_coincident_records_and_uses_geometry(self):
        result = self.snapshot("dcgis")
        self.assertEqual(result["source"]["license"], "CC-BY-4.0")
        self.assertEqual([d["id"] for d in result["devices"]], ["dcgis:101", "dcgis:102"])
        for device in result["devices"]:
            self.assertEqual((device["lat"], device["lon"]), (38.91, -77.02))
            self.assertEqual(device["access_state"], "unknown")
            self.assertIsNone(device["observed_on"])
        self.assertEqual(result["coverage"]["rejected_rows_by_reason"], {"invalid_coordinates": 1})

    def test_rejects_source_errors_partial_responses_and_wrong_projection(self):
        cases = [
            ("osm", {"remark": "runtime error", "elements": []}),
            ("osm", []),
            ("dcgis", {"error": {}, "features": []}),
            ("dcgis", {"exceededTransferLimit": True, "features": []}),
            ("dcgis", {"spatialReference": {"wkid": 3857}, "features": []}),
        ]
        for source, payload in cases:
            with self.subTest(source=source, payload=payload), self.assertRaises(ValueError):
                self.snapshot(source, payload)

    def test_empty_snapshot_retains_source_and_coverage(self):
        result = self.snapshot("osm", {"elements": []})
        self.assertEqual(result["devices"], [])
        self.assertEqual(result["coverage"]["accepted_records"], 0)
        self.assertEqual(result["source"]["fetched_on"], "2026-12-06")

    def test_reordering_conflicting_records_does_not_change_accepted_devices(self):
        original = json.loads((FIXTURES / "osm.json").read_text())
        original["elements"].append(deepcopy(original["elements"][3]))
        reordered = deepcopy(original)
        reordered["elements"].reverse()
        self.assertEqual(self.snapshot("osm", original), self.snapshot("osm", reordered))


if __name__ == "__main__":
    unittest.main()

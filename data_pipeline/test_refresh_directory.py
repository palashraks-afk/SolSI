from datetime import date
import json
from pathlib import Path
import tempfile
import unittest

from refresh_directory import asset, publish, rollback


class DirectoryRefreshTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.data = Path(self.temp.name)
        (self.data / "regions").mkdir()
        self.snapshot = {
            "schema_version": 1, "title": "Synthetic", "center": [34, -117], "jurisdiction": "CA",
            "source": {"id": "osm", "url": "https://example.org/source", "license": "Fixture",
                       "license_url": "https://example.org/license", "attribution": "Synthetic",
                       "fetched_on": "2026-11-01"},
            "counts": {"aed": 1},
            "records": [{"id": "node/1", "kind": "aed", "lat": 34, "lon": -117, "coordinate_kind": "mapped_point"}],
        }
        self.entries = [
            {**{key: self.snapshot[key] for key in ("title", "center", "jurisdiction", "counts")},
             "key": name, "source_id": "osm"} for name in ("one", "two")
        ]
        self.index = self.data / "region-index.json"
        self.index.write_text(json.dumps({"schema_version": 1, "regions": self.entries}))
        self.original = self.index.read_bytes()
        for entry in self.entries:
            asset(self.data, entry).write_text(json.dumps(self.snapshot))
        self.checked = date(2026, 12, 7)

    def test_partial_failure_retains_old_snapshot_and_can_retry(self):
        self.snapshot["source"]["fetched_on"] = "2026-12-07"
        self.snapshot["records"][0]["lat"] = 34.1
        replacement = self.data / "one.json"
        replacement.write_text(json.dumps(self.snapshot))
        missing = self.data / "two.json"
        results = publish(self.data, {"one": replacement, "two": missing}, self.checked, 10_000)
        first, second = json.loads(self.index.read_bytes())["regions"]
        self.assertEqual(first["refresh"]["status"], "published")
        self.assertEqual(asset(self.data, first).read_bytes(), replacement.read_bytes())
        self.assertEqual(second["refresh"]["status"], "stale")
        self.assertNotIn("path", second)
        self.assertEqual(json.loads(asset(self.data, second).read_bytes())["records"][0]["lat"], 34)

        missing.write_text(replacement.read_text())
        retried = publish(self.data, {"two": missing}, self.checked, 10_000)
        self.assertEqual(retried["regions"]["two"]["status"], "published")
        self.assertEqual(retried, {**publish(self.data, {"two": missing}, self.checked, 10_000),
                                   "previous": retried["previous"]})
        rollback(self.data, results["previous"])
        self.assertEqual(self.index.read_bytes(), self.original)

    def test_rejects_inconsistent_counts_coordinates_ids_and_older_sources(self):
        replacement = self.data / "one.json"
        old = self.snapshot["source"]["fetched_on"]
        for change in ("counts", "coordinates", "ids", "older", "oversize"):
            with self.subTest(change=change):
                row = self.snapshot["records"][0]
                original = dict(row)
                self.snapshot["counts"]["aed"] = 2 if change == "counts" else 1
                self.snapshot["records"] = [row, {**row, "lat": 33}] if change == "ids" else [row]
                row["lat"] = 95 if change == "coordinates" else 34
                self.snapshot["source"]["fetched_on"] = "2026-10-01" if change == "older" else old
                replacement.write_text(json.dumps(self.snapshot))
                result = publish(self.data, {"one": replacement}, self.checked, 30 if change == "oversize" else 10_000)
                self.assertEqual(result["regions"]["one"]["status"], "stale")
                self.assertNotIn("path", json.loads(self.index.read_bytes())["regions"][0])
                self.snapshot["records"] = [original]

    def test_rollback_rejects_changed_content_addressed_snapshot(self):
        replacement = self.data / "one.json"
        replacement.write_text(json.dumps(self.snapshot))
        result = publish(self.data, {"one": replacement}, self.checked, 10_000)
        entry = json.loads(self.index.read_bytes())["regions"][0]
        asset(self.data, entry).write_text("{}")
        before = self.index.read_bytes()
        with self.assertRaisesRegex(ValueError, "has changed"):
            rollback(self.data, result["active"])
        self.assertEqual(self.index.read_bytes(), before)

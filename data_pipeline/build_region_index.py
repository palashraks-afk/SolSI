"""Index the independently downloadable Find snapshots with verified row counts."""

from collections import Counter
import json
from pathlib import Path

from catalog_io import compact_write


ROOT = Path(__file__).resolve().parents[1] / "site" / "data"
PILOTS = {"inland_osm": "redlands", "dc_osm": "dc", "dc_registry": "dc"}


def main():
    index_path = ROOT / "region-index.json"
    if index_path.exists():
        active = json.loads(index_path.read_text(encoding="utf-8"))
        if any("refresh" in entry or "path" in entry for entry in active["regions"]):
            raise ValueError("The active index uses staged refreshes. Use refresh_directory.py to publish changes.")
    regions = []
    for path in sorted((ROOT / "regions").glob("*.json")):
        region = json.loads(path.read_text(encoding="utf-8"))
        counts = dict(Counter(row["kind"] for row in region["records"]))
        if {key: value for key, value in region["counts"].items() if value} != counts:
            raise ValueError(f"Inconsistent record counts in {path.name}")
        entry = {key: region[key] for key in ("title", "center", "counts")}
        entry.update(key=path.stem, source_id=region["source"]["id"])
        if "jurisdiction" in region:
            entry["jurisdiction"] = region["jurisdiction"]
        pilot = PILOTS.get(path.stem)
        if pilot and (ROOT / f"walk-{pilot}.json").exists():
            entry["walk"] = pilot
        regions.append(entry)
    regions.sort(key=lambda region: region["title"])
    compact_write(index_path, {"schema_version": 1, "regions": regions})


if __name__ == "__main__":
    main()

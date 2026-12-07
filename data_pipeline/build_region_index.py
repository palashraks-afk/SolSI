"""Index the independently downloadable Find snapshots with verified row counts."""

from collections import Counter
import json
from pathlib import Path

from catalog_io import compact_write


ROOT = Path(__file__).resolve().parents[1] / "site" / "data"
PILOTS = {"inland_osm": "redlands", "dc_osm": "dc", "dc_registry": "dc"}


def main():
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
    compact_write(ROOT / "region-index.json", {"schema_version": 1, "regions": regions})


if __name__ == "__main__":
    main()

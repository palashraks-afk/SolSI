"""Estimate District of Columbia resident proximity to two separate AED snapshots."""

import argparse
from collections import defaultdict
import csv
import hashlib
from io import TextIOWrapper
import json
from math import floor
from pathlib import Path
from zipfile import ZipFile

from catalog_io import compact_write
from distance import metres


ROOT = Path(__file__).resolve().parents[1] / "site" / "data"
CENSUS_URL = "https://www2.census.gov/programs-surveys/decennial/2020/data/01-Redistricting_File--PL_94-171/District_of_Columbia/dc2020.pl.zip"
RADII = (250, 500, 1000)
GRID_DEGREES = .02


def population_points(path):
    blocks, district_total = [], None
    with ZipFile(path) as archive, archive.open("dcgeo2020.pl") as table:
        for row in csv.reader(TextIOWrapper(table, encoding="latin-1"), delimiter="|"):
            if len(row) != 97 or row[0] != "PLST" or row[1] != "DC":
                raise ValueError("Unexpected District of Columbia Census 2020 geography layout")
            summary_level, component = row[2:4]
            if component != "00":
                continue
            if summary_level == "040":
                district_total = int(row[90])
            if summary_level == "750" and int(row[90]) > 0:
                blocks.append(((float(row[92]), float(row[93])), int(row[90])))
    if not district_total or sum(n for _, n in blocks) != district_total:
        raise ValueError("Populated block counts do not reconcile to the district total")
    return blocks, district_total


def cell(point):
    return tuple(floor(value / GRID_DEGREES) for value in point)


def summarize(blocks, total, snapshot):
    grid = defaultdict(list)
    positions = {
        (row["lat"], row["lon"]) for row in snapshot["records"]
        if row["kind"] == "aed" and row["access"].lower() not in {"private", "no", "customers", "permit", "delivery", "staff"}
    }
    for point in positions:
        grid[cell(point)].append(point)
    covered = dict.fromkeys(RADII, 0)
    for point, residents in blocks:
        y, x = cell(point)
        nearest = min(
            (metres(point, marker) for lat in range(y - 1, y + 2) for lon in range(x - 1, x + 2)
             for marker in grid.get((lat, lon), ())),
            default=float("inf"),
        )
        for radius in RADII:
            if nearest <= radius:
                covered[radius] += residents
    return {
        "title": snapshot["title"],
        "source": snapshot["source"],
        "candidate_coordinates": len(positions),
        "thresholds": [
            {"radius_m": radius, "residents": covered[radius], "share": round(covered[radius] / total, 6)}
            for radius in RADII
        ],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("census_zip", type=Path)
    args = parser.parse_args()
    blocks, total = population_points(args.census_zip)
    summaries = {}
    for key in ("dc_registry", "dc_osm"):
        path = ROOT / "regions" / f"{key}.json"
        raw = path.read_bytes()
        summaries[key] = {
            "snapshot_sha256": hashlib.sha256(raw).hexdigest(),
            **summarize(blocks, total, json.loads(raw)),
        }
    with args.census_zip.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    compact_write(ROOT / "coverage-dc.json", {
        "schema_version": 1,
        "method": "census_block_internal_point_straight_line",
        "census": {"year": 2020, "population": total, "populated_blocks": len(blocks), "source_url": CENSUS_URL, "sha256": digest},
        "snapshots": summaries,
    })
    print(total, len(blocks), {key: value["thresholds"] for key, value in summaries.items()})


if __name__ == "__main__":
    main()

"""Download and import Geofabrik extracts for every US state and DC."""

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date
import json
from pathlib import Path
import shutil
import sys
import tempfile
from time import sleep
from urllib.request import urlopen

from build_osm_regions import build
from catalog_io import compact_write


GEOFABRIK = "https://download.geofabrik.de"
INDEX = f"{GEOFABRIK}/index-v1.json"
LARGE = {"california", "texas", "new-york", "florida", "pennsylvania", "ohio", "illinois", "michigan"}
MAX_BYTES = 3 * 1024 ** 3
CONFIG = Path(__file__).with_name("us_states.json")
PACIFIC_BOUNDS = {
    "AS": [-14.65, -171.25, -10.95, -168.0],
    "GU": [13.15, 144.45, 13.75, 144.99],
    "MP": [13.95, 144.75, 20.65, 146.40],
}


def download(url, file):
    for attempt in range(3):
        try:
            with urlopen(url, timeout=90) as response, file.open("wb") as stream:
                length = int(response.headers.get("Content-Length", 0))
                if response.status != 200 or length > MAX_BYTES or response.headers.get("Content-Type", "").startswith("text/"):
                    raise ValueError("Unusable PBF download response")
                count = 0
                while chunk := response.read(1024 * 1024):
                    count += len(chunk)
                    if count > MAX_BYTES:
                        raise ValueError("PBF size exceeds limit")
                    stream.write(chunk)
                if length and count != length:
                    raise ValueError("Extract download was incomplete")
            return
        except (OSError, ValueError):
            if attempt == 2:
                raise
            sleep(2 ** attempt)


def run(state, spec, source, args):
    title, lat, lon = spec
    slug = source["id"].split("/")[-1]
    output = args.output / f"us-{state.lower()}.json"
    urls = source["urls"]
    if args.resume and output.exists():
        snapshot = json.loads(output.read_text(encoding="utf-8"))
        if snapshot["source"].get("download_url") == urls["pbf"]:
            print(state, "cached", sum(snapshot["counts"].values()), flush=True)
            return
    with tempfile.TemporaryDirectory(prefix=f"fastest-reach-{state}-", dir=args.scratch) as work:
        file = Path(work) / f"{slug}.osm.pbf"
        download(urls["pbf"], file)
        bounds = PACIFIC_BOUNDS.get(state)
        spec = (title, slug, [lat, lon], bounds) if bounds else (title, slug, [lat, lon])
        geography = "australia-oceania" if bounds else "north-america"
        snapshot = build(file, spec, args.fetched_on.isoformat(), extract_url=f"{GEOFABRIK}/{geography}/{source['id']}.html")
        snapshot["source"]["download_url"] = urls["pbf"]
        snapshot["jurisdiction"] = state
        if not snapshot["source"]["extract_timestamp"]:
            raise ValueError(f"Undated extract for {state}")
        compact_write(output, snapshot)
    print(state, sum(snapshot["counts"].values()), flush=True)


def main():
    names = json.loads(CONFIG.read_text(encoding="utf-8"))
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fetched-on", type=date.fromisoformat, required=True)
    parser.add_argument("--output", type=Path, default=Path("site/data/regions"))
    parser.add_argument("--scratch", type=Path, required=True)
    parser.add_argument("--index", type=Path, help="Saved Geofabrik index for reproduction")
    parser.add_argument("--state", action="append", choices=names, help="Process only the selected state code")
    parser.add_argument("--resume", action="store_true", help="Reuse existing output for this batch")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    args.scratch.mkdir(parents=True, exist_ok=True)
    if shutil.disk_usage(args.scratch).free < 3 * 1024 ** 3:
        parser.error("Scratch needs at least 3 GiB free")
    if args.index:
        index = json.loads(args.index.read_text(encoding="utf-8"))
    else:
        with urlopen(INDEX, timeout=45) as response:
            index = json.load(response)
    sources = {f["properties"]["id"]: f["properties"] for f in index["features"]}
    selected = {
        code: sources["american-oceania" if code in PACIFIC_BOUNDS else
                      f"us/{'us-virgin-islands' if code == 'VI' else names[code][0].lower().replace(' ', '-')}"]
        for code in (args.state or names)
    }
    ordered = sorted(args.state or names, key=lambda state: (names[state][0].lower().replace(" ", "-") not in LARGE, state))
    failures = []
    with ThreadPoolExecutor(max_workers=2) as pool:
        for group in (ordered[:1], ordered[1:]):
            tasks = {pool.submit(run, state, names[state], selected[state], args): state for state in group}
            for task in as_completed(tasks):
                state = tasks[task]
                try:
                    task.result()
                except Exception as error:
                    failures.append(state)
                    print(state, "failed:", error, file=sys.stderr, flush=True)
    if failures:
        sys.exit("Failed extracts: " + ", ".join(sorted(failures)))


if __name__ == "__main__":
    main()

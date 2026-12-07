"""Cache one official regional PBF atomically for reproducible offline processing."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import tempfile
from urllib.request import urlopen

from build_osm_regions import CONFIG, read_header, snapshot_url


MAX_BYTES = 1024 * 1024 * 1024
SOCAL_PBF = "https://download.geofabrik.de/north-america/us/california/socal/socal-latest.osm.pbf"


def fetch(extract, destination):
    url = SOCAL_PBF if extract == "SoCal" else snapshot_url(extract) + f"{extract}.osm.pbf"
    checksum = hashlib.sha256()
    temporary = None
    try:
        with urlopen(url, timeout=60) as response, tempfile.NamedTemporaryFile(
            dir=destination.parent, suffix=".osm.pbf", delete=False,
        ) as stream:
            temporary = Path(stream.name)
            if response.status != 200 or response.headers.get("Content-Type", "").startswith("text/"):
                raise ValueError("The provider did not return a complete PBF response")
            length = response.headers.get("Content-Length")
            if length and int(length) > MAX_BYTES:
                raise ValueError("The provider's extract exceeds the 1 GiB download limit")
            count = 0
            while chunk := response.read(1024 * 1024):
                count += len(chunk)
                if count > MAX_BYTES:
                    raise ValueError("The extract exceeds the 1 GiB download limit")
                checksum.update(chunk)
                stream.write(chunk)
            if length and count != int(length):
                raise ValueError("The response length differs from the file written")
        timestamp, bounds = read_header(temporary)
        if not timestamp or not bounds:
            raise ValueError("The PBF header lacks a dated extract boundary")
        os.replace(temporary, destination)
        print(destination, timestamp, checksum.hexdigest())
    finally:
        if temporary:
            temporary.unlink(missing_ok=True)


def main():
    choices = sorted({spec[1] for spec in json.loads(CONFIG.read_text(encoding="utf-8")).values()})
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("extract", choices=choices)
    parser.add_argument("cache_dir", type=Path)
    args = parser.parse_args()
    args.cache_dir.mkdir(parents=True, exist_ok=True)
    try:
        fetch(args.extract, args.cache_dir / f"{args.extract}.osm.pbf")
    except (OSError, ValueError, RuntimeError) as error:
        parser.exit(1, f"Extract download failed: {error}\n")


if __name__ == "__main__":
    main()

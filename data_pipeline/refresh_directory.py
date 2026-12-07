"""Validate regional replacements and atomically publish or roll back the Find index."""

import argparse
from collections import Counter
from datetime import date
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
from tempfile import NamedTemporaryFile
from urllib.parse import urlparse


REGION = re.compile(r"[a-z0-9_-]+")
RID = re.compile(r"[0-9a-f]{64}")
KINDS = {"aed", "naloxone", "epinephrine", "bleed", "firstaid", "extinguisher",
         "lifering", "phone", "er", "hospital", "station", "pharmacy"}
COORDINATES = {"mapped_point", "feature_center", "registry_point", "facility_point",
               "address_geocode", "archived_point"}


def digest(content):
    return hashlib.sha256(content).hexdigest()


def json_bytes(value):
    return (json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n").encode()


def replace_file(target, content):
    target.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=target.parent, delete=False) as temp:
        path = Path(temp.name)
        try:
            temp.write(content)
            temp.flush()
            path.chmod(0o644)
            os.fsync(temp.fileno())
            path.replace(target)
        finally:
            path.unlink(missing_ok=True)


def asset(data, entry):
    key = entry["key"]
    if not REGION.fullmatch(key):
        raise ValueError("Invalid region key")
    path = entry.get("path", key)
    if path != key and not re.fullmatch(r"releases/[0-9a-f]{64}", path):
        raise ValueError("Invalid region path")
    return data / "regions" / (path + ".json")


def coordinate(value, limit):
    return type(value) in (float, int) and -limit <= value <= limit


def extract_date(source):
    return date.fromisoformat(source.get("extract_timestamp")[:10] if source.get("extract_timestamp") else source["fetched_on"])


def validate(snapshot, entry, checked_on):
    if snapshot["schema_version"] != 1:
        raise ValueError("Unexpected snapshot schema")
    source = snapshot["source"]
    if source["id"] != entry["source_id"] or snapshot.get("jurisdiction") != entry.get("jurisdiction"):
        raise ValueError("Source or jurisdiction changed")
    for key in ("url", "license_url"):
        url = urlparse(source[key])
        if url.scheme != "https" or not url.hostname:
            raise ValueError("Missing HTTPS provenance")
    if not source["license"].strip() or not source["attribution"].strip():
        raise ValueError("Missing license or attribution")
    fetched = date.fromisoformat(source["fetched_on"])
    if fetched > checked_on or extract_date(source) > checked_on:
        raise ValueError("Source date cannot be in the future")
    center = snapshot["center"]
    if len(center) != 2 or not coordinate(center[0], 90) or not coordinate(center[1], 180):
        raise ValueError("Invalid centre")
    counts = Counter()
    identities = set()
    for row in snapshot["records"]:
        kind, row_id = row["kind"], row["id"]
        if kind not in KINDS or not isinstance(row_id, str) or not row_id.strip():
            raise ValueError("Unknown kind or missing row ID")
        if (kind, row_id) in identities:
            raise ValueError("Repeated or contradictory source identity")
        if (not coordinate(row["lat"], 90) or not coordinate(row["lon"], 180) or
                row["coordinate_kind"] not in COORDINATES):
            raise ValueError("Invalid coordinate or provenance")
        if source["id"].startswith("naloxone-") and (kind != "naloxone" or row.get("provider_listed") is not True):
            raise ValueError("Expected a publisher-listed naloxone provider")
        if source["id"].startswith("equipment-") and (kind not in {"aed", "bleed"} or row.get("reported_equipment") is not True):
            raise ValueError("Expected a publisher equipment listing")
        identities.add((kind, row_id))
        counts[kind] += 1
    if snapshot["counts"] != dict(counts):
        raise ValueError("Declared counts differ from records")
    return fetched


def archive(data, content):
    revision = digest(content)
    target = data / "region-releases" / (revision + ".json")
    if not target.exists():
        replace_file(target, content)
    return revision


def publish(data, candidates, checked_on, max_bytes):
    index_path = data / "region-index.json"
    previous = index_path.read_bytes()
    index = json.loads(previous)
    entries = {entry["key"]: entry for entry in index["regions"]}
    invalid = set(candidates).difference(entries)
    if invalid:
        raise ValueError("Refresh keys absent from the active index: " + ", ".join(sorted(invalid)))
    results = {}
    for key, candidate in candidates.items():
        entry = entries[key]
        try:
            with candidate.open("rb") as file:
                raw = file.read(max_bytes + 1)
            if len(raw) > max_bytes:
                raise ValueError("Candidate exceeds the configured byte limit")
            snapshot = json.loads(raw)
            fetched = validate(snapshot, entry, checked_on)
            active = json.loads(asset(data, entry).read_bytes())
            effective = extract_date(snapshot["source"])
            if (fetched < date.fromisoformat(active["source"]["fetched_on"]) or effective < extract_date(active["source"]) or
                    (active["records"] and not snapshot["records"])):
                raise ValueError("Older or unexpectedly empty snapshot")
            path = "releases/" + digest(raw)
            target = asset(data, {**entry, "path": path})
            if not target.exists() or digest(target.read_bytes()) != path.split("/")[-1]:
                replace_file(target, raw)
            entry.update(path=path, title=snapshot["title"], center=snapshot["center"], counts=snapshot["counts"])
            if (checked_on - effective).days > 180:
                status = {"status": "stale", "checked_on": checked_on.isoformat(), "reason": "Snapshot exceeds 180 days"}
            else:
                status = {"status": "published", "checked_on": checked_on.isoformat()}
        except (OSError, ValueError, KeyError, TypeError) as error:
            reason = str(error) if type(error) is ValueError else type(error).__name__
            status = {"status": "stale", "checked_on": checked_on.isoformat(), "reason": reason[:180]}
        entry["refresh"] = results[key] = status
    current = json_bytes(index)
    before = archive(data, previous)
    after = archive(data, current)
    if current != previous:
        replace_file(index_path, current)
    return {"previous": before, "active": after, "regions": results}


def rollback(data, revision):
    if not RID.fullmatch(revision):
        raise ValueError("Expected a 64-character manifest hash")
    index_path = data / "region-index.json"
    content = (data / "region-releases" / (revision + ".json")).read_bytes()
    if digest(content) != revision:
        raise ValueError("Rollback manifest hash mismatch")
    for entry in json.loads(content)["regions"]:
        target = asset(data, entry)
        if not target.is_file():
            raise ValueError("Snapshot needed for rollback is missing")
        if entry.get("path") and digest(target.read_bytes()) != entry["path"].split("/")[-1]:
            raise ValueError("Snapshot needed for rollback has changed")
    previous = archive(data, index_path.read_bytes())
    replace_file(index_path, content)
    return {"previous": previous, "active": revision}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=Path("site/data"))
    commands = parser.add_subparsers(dest="command", required=True)
    refresh = commands.add_parser("publish")
    refresh.add_argument("candidates", type=Path, nargs="+", help="Candidate JSON files named after existing region keys")
    refresh.add_argument("--checked-on", type=date.fromisoformat, required=True)
    refresh.add_argument("--max-regions", type=int, default=8)
    refresh.add_argument("--max-bytes", type=int, default=32 * 1024 * 1024)
    restore = commands.add_parser("rollback")
    restore.add_argument("revision")
    args = parser.parse_args()
    if args.command == "publish":
        candidates = {path.stem: path for path in args.candidates}
        if not 0 < len(candidates) == len(args.candidates) <= args.max_regions or args.max_bytes <= 0:
            parser.error("Use distinct region keys within the configured region and byte limits")
    # Use the directory inode as a lock, so there is no published lock file or lock-file rotation.
    fd = os.open(args.data, os.O_RDONLY)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX)
        result = (publish(args.data, candidates, args.checked_on, args.max_bytes) if args.command == "publish"
                  else rollback(args.data, args.revision))
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.exit(1, f"Refresh failed: {error}\n")
    finally:
        os.close(fd)
    print(json.dumps(result, indent=2))
    if any(item["status"] == "stale" for item in result.get("regions", {}).values()):
        parser.exit(2)


if __name__ == "__main__":
    main()

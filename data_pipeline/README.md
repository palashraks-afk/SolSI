# AED research snapshots

Run from the repository root with Python 3.9 or newer. The importer uses the standard library. The fixture files are synthetic and should only be used for development and tests.

```sh
python data_pipeline/normalize_aeds.py osm data_pipeline/fixtures/osm.json \
  --fetched-on 2026-12-06 --region 'Synthetic OSM fixture'
python data_pipeline/normalize_aeds.py dcgis data_pipeline/fixtures/dcgis.json \
  --fetched-on 2026-12-06 --region 'Synthetic DC GIS fixture'
python -m unittest data_pipeline.test_normalize_aeds
```

## Reproduce the Washington, DC pilot

Use the date of the download for `--fetched-on`. The downloader requests only public map fields and checks projection, page sizes, record count and repeated IDs. The live service can change during or after an export. Archive the input and generated file when comparing runs.

```sh
mkdir -p /tmp/fastest-reach
python data_pipeline/download_dcgis.py > /tmp/fastest-reach/dcgis-raw.json &&
python data_pipeline/normalize_aeds.py dcgis /tmp/fastest-reach/dcgis-raw.json \
  --fetched-on "$(date +%F)" --region 'Washington, DC GIS public AED layer' \
  > /tmp/fastest-reach/dcgis-v1.json
```

For OSM, supply a successful, bounded JSON response containing `elements`. For example, a local Overpass query can use `nwr["emergency"="defibrillator"](south,west,north,east); out center;` inside an `[out:json][timeout:25];` query. Replace the four bounds with numeric coordinates. Ways and relations need the returned `center`. The importer also accepts OSM API JSON for explicitly selected node IDs. Check [source terms and pilot results](../research/public-aed-sources.md) before publishing extracts or maps.

## v1 contract for Find

| Field | Meaning |
| --- | --- |
| `schema_version`, `region` | Integer schema version and label supplied for the input export |
| `source` | Source ID, URL, license, license URL, attribution and ISO retrieval date for all records in the snapshot |
| `devices[].id`, `source_id`, `source_url` | Source-scoped key, publisher ID and source link. ArcGIS object IDs can change across republishing. |
| `devices[].type`, `lat`, `lon`, `coordinate_kind` | `aed`, WGS84 degrees and coordinate origin. An OSM `feature_center` is an approximate map point. A `registry_point` may describe a building. |
| `devices[].name`, `location_description` | Source text or null. Render as text. |
| `devices[].verification_state`, `observed_on` | `source_reported` and null in these imports. The project has no field observation for these datasets. |
| `devices[].access_state`, `opening_hours_raw`, `access_raw` | `reported` means a raw source claim exists, which can include restrictions. `unknown` means no such claim exists. Raw values are strings or null. Hours are unparsed and can coexist with an access restriction. |
| `coverage` | Input and accepted record counts, missing hours and access evidence counts, duplicate rows, quarantined source IDs, malformed row counts by reason, and skipped non-AED rows |

Identical normalized rows with the same source ID collapse. If valid rows with the same source ID disagree in any exported value, all versions of that ID are excluded and the ID is reported in coverage. Distinct IDs can share coordinates at a single building. Record counts can overstate the number of unique physical devices. An empty successful export means no records were returned for that query.

For Claude U2, use the two fixture commands to build and test source badges, retrieval dates, approximate coordinates and unknown-access states. Serve each license's snapshot separately. Cross-source matching, interpreted schedules, model probabilities and live routing are outside this contract. Use the pilot for research display and preserve dispatcher-first messaging.

## Refresh the app snapshots

These commands use Python 3.11 or newer. Regional PBF extraction also uses PyOsmium `4.2.0`.

```sh
python -m pip install osmium==4.2.0
python data_pipeline/fetch_osm_extract.py SoCal /tmp/fastest-reach/extracts
python data_pipeline/build_osm_regions.py /tmp/fastest-reach/extracts inland_osm --fetched-on "$(date +%F)"
python data_pipeline/build_walk_graph.py /tmp/fastest-reach/extracts redlands --fetched-on "$(date +%F)"
python data_pipeline/build_region_index.py
node --test tests/*.mjs
```

[The region configuration](regions.json) maps each app key to its PBF extract and coverage bounds where clipped. A PBF may be hundreds of megabytes. Keep originals outside the served site and archive them by digest when reproducing a release. The fetch command checks the download, format header and size before replacing the cached file. Snapshot builders write complete files through temporary files. A failed scrape or import leaves the previous snapshot available. Run one writer per output file and review the diff, coordinates and counts before publishing.

Rebuild all three public registry snapshots with `python data_pipeline/build_public_regions.py --fetched-on YYYY-MM-DD`. If you change either DC snapshot, rebuild the dashboard analysis from [the Census ZIP](https://www2.census.gov/programs-surveys/decennial/2020/data/01-Redistricting_File--PL_94-171/District_of_Columbia/dc2020.pl.zip) using `python data_pipeline/build_dc_coverage.py /path/to/dc2020.pl.zip`. Rebuild the index last. The application fetches only the selected snapshots and caches successful loads for offline reuse. [Release coverage and limitations](../research/data-release.md)

## Southern California and staged publication

Reproduce the dated AED scope with the Overpass response archived by its SHA-256. A new Overpass request will use the provider's current map. Keep raw responses outside the served site.

```sh
python data_pipeline/build_socal_aeds.py --fetched-on 2026-12-07 --raw /path/to/overpass.json
node data_pipeline/audit_directory.mjs 2026-12-07
node data_pipeline/compare_walk.mjs
```

Use each source importer to build candidate files outside the served data directory. Then use the staged publisher on Linux to validate and publish replacements for existing index keys. The file names must match the keys.

```sh
python data_pipeline/refresh_directory.py publish --checked-on YYYY-MM-DD /staging/us-ca.json /staging/equipment-socal-osm.json
python data_pipeline/refresh_directory.py rollback MANIFEST_SHA256
```

A run is bounded by a candidate count and bytes per file. Each valid replacement is stored by content hash. The tool switches the shared index atomically after preparing all candidate results. Failed or stale sources retain an explicit stale state, and a failed region retains its last snapshot. Exit code 2 reports at least one stale region. Retry individual candidates or run the same batch again. The JSON result gives the previous and active manifest hashes. Publish the index and referenced assets as part of the same site deployment and retain the archived manifests and files for rollback.

The index retains existing stable keys. The optional `path` identifies an immutable asset and `refresh` gives its last publication attempt. Keep original region assets intact so older manifests can still resolve them. Run the original index builder on a fresh staging copy when adding sources.

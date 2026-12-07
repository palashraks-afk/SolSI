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

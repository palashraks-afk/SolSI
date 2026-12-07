# Fastest Reach data release

The original regional release included 58,434 records in 43 source snapshots, with 40 regional OpenStreetMap extracts and three public registries. Find loads one snapshot at a time and shows the selected source, date, and license. Counts are snapshot rows. A physical device can appear in several snapshots or have multiple registry entries. The earlier AED model demos and historical equipment files remain available from Find.

| Resource | Rows in the new snapshots |
| --- | ---: |
| AEDs | 18,445 |
| Fire extinguishers | 2,825 |
| Life rings | 2,532 |
| Emergency phones | 7,361 |
| First-aid kits | 88 |
| Bleeding-control kits | 73 |
| Emergency room entrances | 348 |
| Naloxone points or distribution sites | 361 |
| Pharmacies | 26,401 |

The earlier worldwide equipment extract adds a separate view of 315 bleeding-control kit rows and 14 naloxone rows. Those historical rows may overlap current ones. No licensed public epinephrine locations were established for these extracts. Pharmacy records carry no evidence of what is stocked.

## Source rights and coverage

- **OpenStreetMap.** Most extracts came from [BBBike city downloads](https://download.bbbike.org/osm/bbbike/). The Redlands and San Diego extracts came from [Geofabrik Southern California](https://download.geofabrik.de/north-america/us/california/socal.html). The derived database files are downloadable under [ODbL 1.0](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors. Each snapshot includes the input hash, date, and extract boundary. Imports cover explicitly tagged nodes and ways. A way is located at its bounding-box center. The exports do not include relations. The Redlands and San Bernardino extract contains 30 records of all kinds, including one AED record across the full bounding box. This count does not establish the inventory for either city.
- **Washington, DC.** The [DC GIS catalog](https://www.arcgis.com/sharing/rest/content/items/ae96db0a66914f05ab09c83f9e9df15f) lists CC BY 4.0. The public layer yielded 2,141 AED records. Attribution goes to DC GIS Open Data, DC Fire and EMS, and National AED Registry. The imported fields provide no opening hours or access details. Registry coordinates can refer to buildings or multiple devices.
- **Vancouver.** The [City of Vancouver inventory](https://www.arcgis.com/sharing/rest/content/items/2e7e2b1906d4461a87d76ad9e731ab65) describes maintained municipal AEDs and labels reuse as CC BY. The layer yielded 81 public inventory records with point geometry.
- **Manitoba.** The [government naloxone layer](https://www.arcgis.com/sharing/rest/content/items/a1d477630d1c4eb097b2ab9ba7f8ac56) listed 357 records marked as participating in the take-home program. The data is used under the [Manitoba Open Data Licence](https://www.gov.mb.ca/legal/copyright.html). These are distribution locations. Hours, stock and eligibility require checking with the provider.
- **Other candidates.** The San Diego County naloxone vending and distribution layers list SanGIS rights reservations. Their reuse terms could not be confirmed. Austin's public provider layer had no explicit standard license in its item metadata. California hospital services could not be linked to a reliably downloadable, verified entrance layer. Those inputs were excluded. [San Diego catalog](https://www.arcgis.com/sharing/rest/content/items/c227f271096e4dcea3b465e5f7ef57d3) · [Austin catalog](https://www.arcgis.com/sharing/rest/content/items/af62b87dacd74681a75c1d55e41082d1)

## Walking pilots

Find estimates outdoor network distance and return distance where mapped paths exist within its Redlands and central Washington, DC pilot boundaries. Start and destination are attached to graph nodes within 85 m. Connector distances are approximate. The graph uses eligible OSM paths and roads, excludes common restrictions and mapped closed barriers, and honors explicit pedestrian one-way tags. It cannot establish sidewalk condition, an accessible entrance, or building access. Outside the graph the app shows straight-line distance. For disconnected records inside it, the app reports the missing connection.

In the AED-only comparison at three fixed starting points per pilot, the committed Redlands comparison snapshot contributed zero AED coordinates inside the graph. In DC, there were 906 connected and nine disconnected registry coordinate pairs, with a median absolute difference of 80 m from the 1.3× straight-line approximation. The DC comparison uses registry coordinates, which can describe building locations. Walking routes and arrival times still require field verification. Run `node data_pipeline/compare_walk.mjs`. [Machine-readable comparison](walk-pilot-validation.json)

## DC source coverage analysis

The 2020 U.S. Census Public Law 94-171 geography file provides internal points and counts for 4,500 populated District blocks. Their populations sum to 689,545. The calculation counts residents in blocks whose internal point lies within 250, 500 or 1,000 metres of at least one reported AED coordinate, run separately for each source. Explicit restrictions in the OSM extract are excluded. At 500 m, the DC public registry covered 90.0% of the estimated 2020 population by this measure and the bounded OSM extract covered 0.9%. The difference reflects recorded points, geography and source scope. It does not measure current population, opening hours, access, walking time or emergency outcomes. [Census source ZIP](https://www2.census.gov/programs-surveys/decennial/2020/data/01-Redistricting_File--PL_94-171/District_of_Columbia/dc2020.pl.zip) · [Machine-readable analysis](../site/data/coverage-dc.json)

## Design handoff

Find reads [the area index](../site/data/region-index.json) and the per-area files in [regions](../site/data/regions). The area index carries a stable key, center, source ID, category counts, and optional walk pilot. Every region file has a `source`, `counts`, and `records` array. Each record carries a source-local ID, item key, coordinates, coordinate kind, and source text. Source IDs keep registry and OSM records separate. Keep the source label and stale-data date visible and preserve explicit unknown and empty states.

The existing simulation still uses `area_*.json`. The new directory uses the regional snapshots without probabilistic access scores. For routing, [walk.js](../site/assets/js/walk.js) returns directed distance estimates with separate outside-window and disconnected results. Results reads [the aggregate DC analysis](../site/data/coverage-dc.json). Future field results use [the separate validation contract](field-validation-v1.md). The release integration preserves Claude’s navigation and practice views alongside evidence-separated listings. [Assessment handoff](assessment-handoff-v1.md) · [Directory coverage audit](directory-audit-2026-12-07.json)

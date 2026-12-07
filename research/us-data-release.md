# Nationwide Find and Improve

Find covers all 50 states, DC, and American Samoa, Guam, the Northern Mariana Islands, Puerto Rico, and the U.S. Virgin Islands. Choose a state, search for a Census place or ZIP area, click the map, or choose **Use my location**. Location permission is optional. The app uses the browser's reported coordinates as a starting point and checks adjacent jurisdictions within 40 km for nearby records. Exact location and search text stay in the browser. The app requests the selected jurisdiction's data and map tiles for the area being viewed.

The nationwide catalog adds **98,701 source rows**. Existing city and local registry snapshots remain available. A location can have multiple records. App totals describe source rows and can include overlap.

| Source | Rows | Coverage and limitations |
| --- | ---: | --- |
| OpenStreetMap | 36,103 | Team extracts from Dec 6, 2026, and newer Geofabrik extracts for selected jurisdictions. Includes 2,956 AEDs, 1,022 extinguishers, 306 life rings, 10,363 emergency phones, 393 emergency-room entrances, 130 first-aid kits, 5 bleeding-control kits, 11 naloxone locations and 20,917 pharmacy rows. |
| CMS facilities reporting emergency services | 3,621 | 3,059 facility pins joined to USGS by normalized address, state and ZIP. For another 562 facilities the Census address geocoder returned an exact match with the same state and ZIP. 880 reporting facilities were unplaced. Coordinates describe facilities or interpolated address points. |
| USGS The National Map | 58,977 | Fire/EMS and ambulance-service facility records. Staffing, dispatch and walk-in access are unknown. Call 911 for fire or medical response. |

## Sources and handling

- The [team's OpenStreetMap tiles](https://github.com/Spondasas/presidential-si-challenge/tree/5059375/site/data/world) were assigned to Census boundaries. The earlier [equipment extract](../site/data/items.json) supplies additional explicitly mapped naloxone records. The archived points carry reported hours but lack original OSM record IDs and access tags. Fresh [Geofabrik extracts](https://download.geofabrik.de/) preserve IDs and include tagged nodes and ways. The app attributes this derived database to [OpenStreetMap contributors under ODbL 1.0](https://www.openstreetmap.org/copyright). A zero count describes this extract. American Samoa had zero matches in the selected OSM equipment categories, and its USGS station feed is available.
- CMS's [Hospital General Information](https://data.cms.gov/provider-data/dataset/xubh-q36u) supplies the emergency-services flag. The site uses [USGS facility coordinates](https://carto.nationalmap.gov/arcgis/rest/services/structures/MapServer/14) and the [U.S. Census address geocoder](https://geocoding.geo.census.gov/geocoder/) for public facility addresses only. It discards ambiguous joins and non-exact geocode matches. The published pins can be used to identify facility records. Call 911 for a serious emergency and follow the dispatcher.
- The [USGS Structures service](https://carto.nationalmap.gov/arcgis/rest/services/structures/MapServer) provides facility locations from the fire/EMS and ambulance-service layers. The USGS describes its federal information under its [copyright and credits policy](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits).
- Census TIGERweb supplies 56 boundaries, 32,642 incorporated or designated places, and 33,791 ZIP Code Tabulation Area internal points. City and ZIP searches use representative points. Some postal ZIP codes lack a Census area. GPS or map selection can be used in these cases. [TIGERweb](https://tigerweb.geo.census.gov/tigerweb/)
- DC geolocation also loads the separately attributed DC GIS AED registry. The Redlands and central DC pedestrian pilots are used inside their mapped areas. Elsewhere Find displays straight-line distance. Improve offers descriptive AED coverage, missing-hours and reported-schedule views nationwide. The previous retrieval experiments remain labeled as historical simulations.

## Emergency descriptions

Help uses a local, rule-based text classifier to suggest an existing sourced first-aid card from the description. It prioritizes contacting a dispatcher for critical, pediatric, conflicting or ambiguous cases. Unsupported descriptions produce an explicit unclear result. It stores no symptom text and sends none to a server. The selected cards are fixed educational content. Instructor review and field validation are pending.

## Reproduction

Run from the repository root. Use Python 3.11+ and install `osmium==4.2.0` for PBF extraction. The hospital refresh sends public facility addresses to the Census batch geocoder. The device location in Find never uses that service.

```sh
python data_pipeline/build_us_locations.py
python data_pipeline/build_us_hospitals.py --fetched-on "$(date +%F)"
python data_pipeline/build_us_stations.py --fetched-on "$(date +%F)"
python data_pipeline/build_us_regions.py --state WY --scratch /tmp/fastest-reach-us --fetched-on "$(date +%F)"
python data_pipeline/build_region_index.py
node --test tests/*.mjs
python -m unittest data_pipeline.test_normalize_aeds model.test_score_field
```

The full OSM refresh takes substantial time and transfer. The importer caps each temporary download, limits concurrent downloads and atomically replaces completed snapshots. For the archived release, extract `site/data/world/aed` and `site/data/world/us` from the referenced team commit with Git, then use `data_pipeline/import_us_world.py --help`. Refresh source families separately and rebuild the index last.

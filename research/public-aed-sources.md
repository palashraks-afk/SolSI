# Public AED sources

Checked December 6, 2026 (Pacific time). Coverage counts describe records in the checked exports. They do not establish how many devices exist, where a member of the public can enter, or whether a device is available at a particular time.

## Equipment data

| Source | Coverage and access | Rights and import decision | Refresh |
| --- | --- | --- | --- |
| [DC GIS public AED layer](https://www.arcgis.com/sharing/rest/content/items/ae96db0a66914f05ab09c83f9e9df15f) and [ArcGIS REST](https://maps2.dcgis.dc.gov/dcgis/rest/services/DCGIS_DATA/Health_WebMercator/MapServer/9) | Washington, DC registry export. Checked the full paginated response. It contained 2,141 records with point geometry, zero with access or hours fields. Some records share coordinates. | Catalog specifies [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Attribute DC GIS Open Data, DC Fire and EMS, and National AED Registry. Use the REST geometry in WGS84. The separate latitude and longitude attributes were rounded in checked rows. Import the public layer only. | Manual dated export. The catalog item modification date and GIS edit dates do not verify current device access. |
| [OpenStreetMap](https://www.openstreetmap.org/copyright), [OSM API](https://wiki.openstreetmap.org/wiki/API_v0.6), [Overpass use policy](https://dev.overpass-api.de/overpass-doc/en/preface/commons.html) | Volunteer-mapped features worldwide, with uneven coverage. A live OSM API lookup returned all three node IDs from the existing Seattle export. Redlands coverage remains unverified. | ODbL 1.0, © OpenStreetMap contributors. Keep extracts separate from DC GIS. Import explicitly tagged AEDs and preserve opening hours and access only as reported. | Date and archive bounded query results. An unsuccessful or region-inappropriate endpoint response is not an empty coverage result. |
| [Boise](https://www.arcgis.com/sharing/rest/content/items/42ab9ac1a7f6444fbb2e94d55847aabd) and [Pleasanton](https://www.arcgis.com/sharing/rest/content/items/64bf7541be0d4782816b44a349f6bbd6) | Public ArcGIS layers for city-maintained devices. Boise lists some seasonal locations. | Item terms reviewed. Both contain disclaimers. An explicit redistribution grant was not established, so these layers are excluded from this increment. | Check local terms and refresh cadence before import. |
| [PulsePoint AED](https://www.pulsepoint.org/pulsepoint-aed) | Registry access and terms could not be verified from this environment. | No reuse permission or public bulk export verified. Excluded. | Revisit if the provider confirms programmatic and redistribution terms. |

## Supporting sources

| Source | Potential use and current status |
| --- | --- |
| [Overture Maps attribution](https://docs.overturemaps.org/attribution/) and [building schema](https://docs.overturemaps.org/schema/reference/buildings/building/) | Building and route context. The theme-specific license and upstream attribution apply. Record dataset release, theme, and attribution when importing. A footprint does not establish building access or equipment placement. |
| [U.S. Census 2024 ACS 5-year API metadata](https://api.census.gov/data/2024/acs/acs5.json) | Accessible machine-readable U.S. population denominators for a later coverage analysis. Use release-specific geography and margins of error and check the selected table's metadata. |
| [CDC open-data catalog API](https://data.cdc.gov/api/catalog/v1?search_context=data.cdc.gov&q=cardiac%20arrest) | Accessible dataset discovery for public-health context. Check the individual dataset's coverage, terms and update date. Excluded from the AED import. |
| [DailyMed REST services](https://dailymed.nlm.nih.gov/dailymed/app-support-web-services.cfm) | Accessible documentation for drug-label data. Labels establish neither pharmacy stock nor equipment placement. Excluded from the AED import. |
| [American Heart Association CPR and ECC guidelines](https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines) | Clinical reference candidate. Access from this environment returned 403 and reuse terms remain unverified. This increment contains no clinical content. |

## Existing pipeline audit

- [model/common.py](../model/common.py) reads arrays from locally staged Overpass extracts, takes AED nodes only, and retains the row with the most tags for repeated IDs. Its opening-hours label is whether the string is exactly `24/7`. That label describes the map record.
- [model/confirm.py](../model/confirm.py) generates the current site area files with map fields and model probabilities. [The area index](../site/data/areas.json) contains three Seattle records and one Inland Empire record. These files carry shared ODbL attribution but have no per-export retrieval date. The Inland Empire file's single point is west of Redlands and does not establish coverage there.
- Redlands was the first local candidate. Regional Overpass requests failed to return a usable result, and targeted ArcGIS discovery did not establish a usable local AED inventory. Washington, DC is the first U.S. pilot with a verified bulk endpoint and explicit license. D.C. results do not fill the Redlands coverage gap.
- The frozen model, site data, route logic and first-aid material remain in their existing workflows. The new source-separated contract is documented in [the pipeline README](../data_pipeline/README.md).

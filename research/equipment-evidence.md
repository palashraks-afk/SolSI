# Equipment directories and facility leads

Find keeps publisher-listed equipment and providers in the normal results. Optional **Facility leads** use a separate list and map layer. The **law-based** option shows reviewed legal scope and conditional matches. **All facility leads** also shows places to call based on facility type. Leads show the facility location, distance and a source for checking. They never enter the equipment counts or the AED model's route and probability calculations.

## New published equipment records

| Published source | Rows served | Limits |
| --- | ---: | --- |
| [Southern California OpenStreetMap AED node query](../site/data/regions/equipment-socal-osm.json) | 208 mapped nodes from 209 source rows | Bounded query clipped to California. The placed point can be inside a facility. One point outside the scope was excluded. |
| [NYC AED inventory](https://data.cityofnewyork.us/d/2er2-jqsx) | 7,392 mapped AED rows from 7,527 source rows | Health Department, NYC REMSCO and Department of Education inventory published under NYC Local Law 91 of 2023. A point may represent a group of devices or a location inside a building. |
| [Safe Chicago](https://data.cityofchicago.org/d/mrzc-49gi) | 67 AED and 508 bleeding-control rows from 599 source rows | City facility inventory. Some rows refer to multiple devices at the same location. The publisher's row-update date was in 2024. Serial numbers were excluded. |
| [Connecticut Naloxone pharmacies](https://data.ct.gov/d/c78t-hiax) | 536 mapped pharmacy locations | Public-domain state provider list. Stock and current store hours require checking. |
| [Austin/Travis County naloxone distribution](https://www.arcgis.com/sharing/rest/content/items/1e8d56dd01354943beb4a0e4c9920637) | 32 locations, 30 with publisher-listed hours | Austin Public Health and Travis County Health and Human Services published data. Confirm live access and eligibility with each site. |
| [Worcester naloxone locations](https://www.arcgis.com/sharing/rest/content/items/6adab511c81f41b2a6306334e99d4a89) | 36 locations, 32 with publisher-listed hours | The City permits distribution with attribution and preservation of its metadata. The snapshot links the intact source item. |

The [national ArcGIS naloxone distribution layer](https://services3.arcgis.com/1pxU2hJU9ZszJDcX/arcgis/rest/services/PrescriptionDrugLocations/FeatureServer/0) returned 27,681 rows. The [publisher item](https://www.arcgis.com/home/item.html?id=13903a78e86048ceb05e4c16ce1f58dc) gives no explicit reuse license. Sample rows included 2019 entries. Find links the existing directory so users can consult it in context. It also links [NEXT Distro](https://nextdistro.org/naloxone) and [Wisconsin DHS's published locator](https://www.arcgis.com/home/item.html?id=3880ec267a7049b5b876eb943e9bae57). Those external files have their own coverage, update schedules and usage terms.

## Facility records and hours

The release contains 296,911 facility rows across all 50 states, DC and the five inhabited territories. It uses 27 facility types. Sources include [NCES EDGE](https://nces.ed.gov/programs/edge/Geographic/SchoolLocations), [The National Map](https://carto.nationalmap.gov/arcgis/rest/services/structures/MapServer), existing [CMS/USGS facilities](us-data-release.md), [Pennsylvania's public-domain pharmacy directory](https://data.pa.gov/d/ysdx-4vmi) and bounded [OpenStreetMap extracts](https://www.openstreetmap.org/copyright). Rows may overlap across sources. The Pennsylvania feed identifies pharmacies and gives no naloxone stocking guarantee, so it supplies 3,324 facility leads.

11,012 facility rows have map-reported schedules. Source-published retail, school or facility hours describe the facility. Access to equipment or medication can differ. A government facility with no schedule can inherit an OSM schedule only when the normalized facility name matches a single mapped location within 150 m and the facility types are compatible. The source item ID is retained on that row. Other hours are left unknown. School hours were sparse. Visitor access, public entrance restrictions and staffed hours still need checking.

The [facility policy](../site/data/facility-policy.json) cites each reviewed law and explicitly distinguishes requirements with eligibility to check. Current rules cover:

- New York public instructional facilities and qualifying health clubs for AEDs. California and Massachusetts health-club laws have their own eligibility rules.
- California local educational agencies for emergency epinephrine delivery systems. The device form and public access remain unknown. California school AED requirements depend on athletics participation.
- Illinois schools for opioid antagonists. The law provides a reasonable-effort provision during shortages.
- Texas schools for bleeding-control stations and district campus AEDs. The district AED lead carries its own applicability check.
- California public pools for rescue rings, with a spa exemption pathway. An additional first-aid kit and operating-phone rule depends on lifeguard staffing.
- OSHA workplace first-aid and fire-extinguisher provisions are cited as general guidance. The app does not derive a specific obligation for a business from its category.

Legal matches help research and verification. The release covers selected reviewed laws and leaves other jurisdictions and facility types under the ordinary lead rules. No nationwide school epinephrine inventory or verified inventory of every public-facing device was available.

## Map and reproduction

Find starts with a bundled [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) and [U.S. Census TIGERweb](https://tigerweb.geo.census.gov/tigerweb/) geographic overview. Optional streets use [OpenStreetMap](https://www.openstreetmap.org/copyright) and optional satellite uses [USGS The National Map imagery](https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer). Choosing an online map shares the viewed area with that provider. The repository includes MapLibre GL 4.7.1 and its license notices. A flat overview stays visible when WebGL is unavailable. Online provider tiles are excluded from the offline cache.

For city inventories and naloxone point data, use `data_pipeline/build_city_equipment.py` and `data_pipeline/build_naloxone_regions.py`. The latter writes PA pharmacy locations as a separate lead input. Extract OSM facility points and hours from dated PBF files with `data_pipeline/extract_facility_osm.py`, then run `data_pipeline/build_facility_leads.py --help` for the NCES and federal data import. The scripts retain source dates and coordinate provenance. Rebuild `data_pipeline/build_region_index.py` after refreshing equipment snapshots.

## December 7 source checks

- San Diego County's distribution layer returned 43 locations, with a publisher date of October 21, 2025 and SanGIS rights reservations. The vending-machine item was public, and its layer query did not return a usable result. Find links the county distribution map. [Distribution item](https://www.arcgis.com/home/item.html?id=11b3e21849b94101b5f761a10282b83b) · [Vending item](https://www.arcgis.com/home/item.html?id=c227f271096e4dcea3b465e5f7ef57d3) · [SanGIS legal notice](https://www.sangis.org/legal-notice)
- An ArcGIS owner name beginning with `LA_County` resolves to an Ontario municipality in the publisher's description. It supplies no Los Angeles County AED coverage. For Los Angeles County naloxone, Find links the public-health resource page. [Ontario catalog record](https://www.arcgis.com/home/item.html?id=3267a2d20a86420d8136cb9b5fc71713) · [Los Angeles County Public Health](http://publichealth.lacounty.gov/sapc/public/overdose-prevention.htm#accessing-naloxone)
- The verified national ArcGIS count is 27,681. The item dates to 2019 and covers both distribution and prescription-drug drop-off locations. Reuse terms and modern completeness are unresolved. [Publisher item](https://www.arcgis.com/home/item.html?id=13903a78e86048ceb05e4c16ce1f58dc)
- Within 40 km of representative points, the integrated directory shows 147 AED rows near central Los Angeles, 90 near San Diego and 15 near Redlands. El Centro, Loving County and several Pacific samples had no matching records for the four audited categories. The audit includes both map and registry records and a traceable source table. Physical devices and historical records can overlap. [Coverage audit](directory-audit-2026-12-07.json)

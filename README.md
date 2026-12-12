# presidential-si-challenge
Student project for the 2027 Presidential SI Challenge.


---

# Lifegrid

An entry in progress for the Presidential Super Intelligence (SI) Challenge. SI is the challenge's term for AI.

**The nearest defibrillator may be locked.** Lifegrid estimates which lifesaving item can actually be reached, plans the order to try them, and sends two helpers different ways. Then it works on tomorrow: where help is slow, which device to go and check, and which one to ask to have opened.

> A student research prototype. It has not been field verified or used in an emergency, and it has saved no lives. In a real emergency call 911.

## Run it

```
python -m http.server 5178 --directory site
```

Open http://localhost:5178. On localhost the call button simulates 911 and never opens a phone app. A public HTTPS deployment enables the live 911 link outside practice mode. Find uses bundled MapLibre and opens on a local overview. Selecting OpenStreetMap streets or USGS imagery shares the viewed area with the tile provider. Tilting an online map shows 3D buildings. The list works when the interactive map is unavailable. Downloaded practice cards retain their text and local canvas visuals offline.

The header has four destinations. Every other page is linked from About and still works offline as before.

| Destination | What it does |
|---|---|
| Help | Describe what’s happening in text or with on-device speech. The emergency action is available immediately. The local assessment can suggest a possible condition or show uncertainty. |
| Find | Search mapped defibrillators by location or browse by area. Other equipment and places are available under a disclosure. |
| How to use | Two parts. **Equipment**: a step-by-step tutorial for each item. **First-aid steps**: choose a situation such as seizure to read the fixed steps. Practice cards for AEDs, nasal naloxone, tourniquets, life rings and supported EpiPen models include rotatable illustrations. |
| About | The pitch, limits, related work, SI disclosure, and links to the pages below |

| Linked from About | What it does |
|---|---|
| Community impact | Three layers for defibrillators at night: where help is slow, what to check first, what to open. Counts the people living in slow areas (WorldPop) and can show them as 3D bars |
| AED route replay | Compare three search strategies on a shared timeline, with fictional access outcomes and simulated return times. |
| Research & results | A dashboard (performance, calibration, simulation, field check) and the pre-written tests, passes and failures, and what was checked afterwards |
| How it works | The idea as a scroll-through street |
| The kit | The four main items |
| Devices | Browse or search for emergency equipment by name. See models, mapped locations, and related practice cards. |
| Field check | Record what a team can really reach, and export it |
| Practice guide | Say or type a practice situation and step through the card |

### First-aid Cards

Open **How to use**, then **First-aid steps**, and choose a situation. Steps that mention equipment with mapped listings include a **Find nearest** link. Find keeps the equipment type selected. Choose **Use my location**, enter a city, ZIP or coordinates, or pick a point on the map. Nearby results use access evidence and labeled distance estimates. For **EpiPen or EpiPen Jr**, match both the name and the cap wording, then choose **Full body** in the 3D viewer to see the outer thighs marked on a complete figure. Drag the object to turn it, or use the arrow buttons or keyboard arrow keys. The models and steps are for practice while they await clinical review.

### Help someone practice demo

Choose **Start AED demo** on About, or open `/index.html?practice=1&sample=aed` directly. The example links to **Compare AED routes**, the AED tutorial, and nearby equipment listings.

For the other practice examples, open Help and select **Try the practice demo**. Use **Describe the practice scenario** for the fictional allergy case, or choose the AED or naloxone example to try the description-to-Find handoff. **Simulate 911 call** opens a practice dispatcher prompt and cannot dial. Open **Devices** and choose **Epinephrine auto-injector**, then match the exact name and cap wording on the label. The fictional device is **EpiPen Jr** with the clear cap marked **TWIST TO REMOVE CAP**.

- Voice input requires a browser with on-device Web Speech recognition and an installed U.S. English language pack. Use the text fields and buttons if local speech or microphone access is unavailable. Card read-aloud needs an on-device English voice.
- Notes, addresses and transcripts stay in the page. They clear when entering or leaving practice or navigating away. The Help page has no field submission, audio recording, or analytics.
- Each new EpiPen card records its exact label match, official Instructions for Use, version, and review status in [help-cards.js](site/assets/js/help-cards.js). Both clear twist-cap cards and all existing first-aid cards are practice-only pending qualified clinical review. Other versions, trainers, and other auto-injectors have no matching device card in this build. Before enabling a card in the emergency flow, a qualified reviewer must check the specific version’s label match, steps, illustration, and spoken wording, and record their name, qualification, date, and approved version in the card data.
- In a U.S. emergency, use **Call 911** and follow the dispatcher’s instructions first. [National 911 Program](https://www.911.gov/calling-911/)

## Three layers

1. **Now.** In an emergency: which to try, in what order, and how two helpers should split.
2. **Check.** This week: which device with unknown access is most worth visiting, ranked by how much the answer would change where people run.
3. **Fix.** This year: which device listed as closed at night would matter most if it could be reached all the time.

Layer 3 is close to existing placement research ([Sun 2016](https://doi.org/10.1016/j.jacc.2016.03.609), [Chan and colleagues](https://doi.org/10.1287/mnsc.2015.2312)) and has not been tested here. For layer 2, our limited searches did not find this ranking used for AEDs.

## The problem

- About 350,000 people in the United States have a cardiac arrest outside hospital each year, and about 90% die ([American Heart Association](https://newsroom.heart.org/facts/cpr-cardiopulmonary-resuscitation-and-updated-guidelines-2025)).
- In a Copenhagen registry, bystander defibrillation was 13.8% when a device within 200 m was accessible and 4.8% when it was not; 30-day survival was 28.8% against 16.4% ([Karlsson 2019](https://research.regionh.dk/da/publications/automated-external-defibrillator-accessibility-is-crucial-for-bys/)). Observational.
- A Swiss map analysis found 28.9% of people within 300 m of a 24-hour device, against 51.6% if every registered device were open all hours ([analysis](https://smw.ch/index.php/smw/article/download/4928/6555?inline=1)).
- Showing people a map is not enough on its own: the [SAMBA trial](https://jamanetwork.com/journals/jamacardiology/fullarticle/10.1001/jamacardio.2022.4362) found no significant gain in bystander AED attachment (13.2% against 9.5%).

None of these studies tested this project.

## What is different

Existing maps and registries, such as PulsePoint, show where devices are. This project treats "can I actually get it?" as unknown, estimates it when the record is silent, and plans a search order and a two-helper split around that doubt. Our searches did not find this combination. That is not proof nobody has built it.

## Equipment directory

Find indexes 165,914 source rows in 217 dated regional snapshots and covers all 50 states, DC, and the five inhabited U.S. territories. It includes city equipment inventories, public-health provider listings, and 208 Southern California OpenStreetMap AED nodes from the December 7 query. Counts are source rows. Access and stock can change, and facility leads are shown separately from equipment. Pedestrian-network estimates cover parts of Redlands and Washington, DC. [Coverage audit](research/directory-audit-2026-12-07.json) · [Source notes](research/equipment-evidence.md) · [Rebuild or refresh the data](data_pipeline/README.md)

## Results

The rules in [model/PROTOCOL.md](model/PROTOCOL.md) and the model were committed before the confirmation run, which was made once: trained on 1,559 records in five European cities, scored on 66,431 others.

| Prediction | Outcome | Numbers |
|---|---|---|
| H1: model beats "indoor means limited" by 2 or more points of balanced accuracy, interval above zero | **Failed** | 67.6% against 64.5%; difference +3.1, 95% interval -0.7 to 6.7 |
| H2: lower Brier score than the rule where there is no indoor tag | Passed, weakly | 0.355 against 0.645. A single flat guess scores 0.245, so both are worse than that |
| H3: the planner gets a device sooner with the model than with the rule | Passed, small | 2.8 s sooner in simulation, 95% interval 1.2 to 4.3 |

In the same simulation (3,000 invented emergencies, 576 places): planning with the model was 12.5 s sooner than walking to the nearest (7.3 to 17.4), and two split helpers were 24.4 s sooner than two who both ran to the nearest (18.7 to 29.3). The model was overconfident: records it scored near 96% were listed 24/7 about 77% of the time.

### Checked afterwards (exploratory)

- Trained on all regions but one and tested on the one left out: balanced accuracy 76.4% against 74.7% for the rule, AUC 0.86 against 0.75, Brier 0.21 against 0.27 (weighted by records). On balanced accuracy the model led in only 4 of 13 regions. In Asia neither did better than chance.
- Trained on other one-degree map squares, neighbours included: 88.4% against 65.0%. This is likely optimistic, because neighbouring places share mapping habits.

These were chosen after seeing the failure and need a new pre-written test.

### A fourth test: what to check first

[model/CHECK_PROTOCOL.md](model/CHECK_PROTOCOL.md) and the code were committed before it was run, once. Checking one device in ten in each of 60 map areas, chosen by value of checking, got a device back 1.9 s sooner than checking at random (95% interval 1.1 to 2.8) and 1.3 s sooner than checking the busiest spots (0.5 to 2.5). It passed its rule. **The gain is small**, it is a simulation, and these records had already been used for the earlier tests.

### Second study: 14 models, much more training data

Rules in [model/COMPARE_PROTOCOL.md](model/COMPARE_PROTOCOL.md) and the chosen model were committed before the fresh records were scored. Chosen by cross-validation on 67,990 records: logistic regression on tags, words and location (Brier 0.085 against 0.237 for the rule; balanced accuracy 88.8% against 65.0%). On 165 fresh records it beat the flat guess and the rule (passed), though two other candidates scored lower there. It is weak in Asia and in the US and Canada. The site now uses it for the 113,174 defibrillators with no listed hours. Full gaps: [research/gap-analysis.md](research/gap-analysis.md).

### Data limits

The site covers all 181,327 defibrillators downloaded on 2026-12-06 (68,153 list hours). Only 92 of the first study's saved records are in the United States and Canada. Public maps listed 315 bleeding-control kits, 14 naloxone points and no epinephrine pens in the tags checked. "Listed 24/7" is what a volunteer recorded, and has not been verified by this project.

## Safety choices

- Help labels 911 as the U.S. emergency number and directs users elsewhere to their local emergency number. Practice calls are simulated.
- First-aid and device cards use fixed, sourced text. The current cards await qualified clinical review and appear only in the practice demo.
- Card search matches existing names locally, leaves multiple matches for the user to choose from, and requires an exact label selection for auto-injectors. Dispatcher notes never enter card search.
- An unlisted device is never shown above 75% on the Find page.
- A lone rescuer is told to start CPR and follow the dispatcher, not go searching.
- Field records stay in the browser unless exported.
- The model is used for defibrillators only. Pharmacy and ER points show distance, with a warning, not a search plan.
- Find labels straight-line distance and outdoor pedestrian estimates. Walking directions send the chosen start and destination to OpenStreetMap only when selected. The help flow keeps dispatcher and stay-with-person guidance visible.
- The "people in gaps" count is labelled as an estimate of where people live, with its source. No page claims lives saved.

## Rebuild the numbers

Download OpenStreetMap `emergency=defibrillator` nodes into a folder (Overpass JSON `elements` lists), then:

```
pip install numpy scipy scikit-learn
python model/develop.py <data folder>   # model choice, development cities only
python model/confirm.py <data folder>   # the pre-written tests
python model/explore.py <data folder>   # checks made afterwards
python model/check.py <data folder>     # the "check first" test
python model/places.py                  # download the other item types
python model/download.py <empty folder>             # every defibrillator worldwide
python model/compare.py <data> <world> choose       # compare 14 models
python model/compare.py <data> <world> confirm      # once, on fresh records
python model/after.py <data>                        # checks made afterwards
python model/worldmap.py <data> <world>             # the files the site loads
node --test tests/*.mjs
```

## Data and map sources

| What | Source | Licence |
|---|---|---|
| Device and place records | OpenStreetMap contributors, via Overpass | [ODbL](https://www.openstreetmap.org/copyright) |
| Map tiles and 3D building heights | [OpenFreeMap](https://openfreemap.org) (no key), OpenMapTiles schema from OpenStreetMap | [OpenFreeMap terms](https://openfreemap.org/tos); © OpenMapTiles, © OpenStreetMap contributors |
| Map library | [MapLibre GL JS](https://maplibre.org) 4.7.1 | BSD-3-Clause |
| People per 100 m cell (Zurich, Copenhagen, London) | WorldPop 2020, constrained, UN-adjusted. Bondarenko et al. 2020, [doi:10.5258/SOTON/WP00685](https://doi.org/10.5258/SOTON/WP00685). Cut with `model/population.py` | CC BY 4.0 |
| Walking directions (link only) | openstreetmap.org directions, FOSSGIS OSRM foot profile | Opens their site; nothing is sent from ours |

WorldPop estimates where people live, not where they are at night. The page says so next to the number.

## Still to do (team work)

1. Carry out [research/field-check-protocol.md](research/field-check-protocol.md).
2. Have a certified instructor review the first-aid cards.
3. Test the pages with people who did not build them, and record what confused them.
4. Make the video.

## SI disclosure

Claude (made by Anthropic), an SI tool, helped choose and shape the idea, ran searches, wrote the analysis code, the website and these documents, ran the tests and assigned planning scores. ChatGPT and Codex (OpenAI) helped build and test the replay, equipment models, and release integration. The team has to check the work, read the sources, make its own decisions, do its own fieldwork and disclose this help in the submission.

## Earlier ideas

Kept as a record of how the project got here: [research/idea-log.md](research/idea-log.md), [research/second-pill-trailblazer-research.md](research/second-pill-trailblazer-research.md) and [research/scripts/](research/scripts/) (exploratory; do not quote their output as verified).

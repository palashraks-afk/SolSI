# Fastest Reach: shared work log (Claude ⇄ Codex)

One entry per feature. Owners update their own rows; the other agent adds review notes underneath. GitHub PRs stay the source of truth. Extends `research/shared-development-roadmap.md`; it does not replace it.

## Integration base (2026-12-07)

| Item | State |
|---|---|
| `main` | `eea4b14`, PR #8 (nationwide directory, Help review gate, current visual design) |
| PR #9 `codex/fastest-reach-equipment-evidence` | Open, based on `main`. Equipment inventories, facility leads, local MapLibre, street/satellite, no-WebGL overview |
| `codex/clear-navigation-3d-cards` | No PR yet, based on `main`. Devices tab, First-aid Cards page, call-first Help, localhost-simulated 911, 3D practice models |
| `claude/describe-journey` | Merge of the two above (conflicts in `find.html`, `find.js`, `style.css`, `sw.js`, resolved as described in the merge commit) plus the journey below. Should land **after** PR #9 and the navigation branch, or be rebased onto `main` once they merge |

## Features

### J1: Describe → assess → do now → equipment → where → how to use
- **Owner:** Claude. **Reviewer:** Codex (assessment fixtures, equipment mapping, gate).
- **Base:** `claude/describe-journey`.
- **Files changed:** `site/index.html`, `site/assets/js/help.js`, new `site/assets/js/journey.js`, `site/assets/css/help.css`.
- **Interfaces read (not changed):**
  - `triage()` in `triage.js`: statuses `possible / ambiguous / dispatcher / unclear / empty`.
  - `FIRST_AID`, `DEVICES`, `canShowCard`, `isApproved` in `help-cards.js`.
  - Find's `?item=<key>&near=1` contract.
- **Contract the journey adds:** `journeyPlan(triageResult, { who, breathingAnswer })` returns `{ level, mayBe[], doNow[], equipment[], question }`.
  - It only selects fixed strings and card keys.
  - It never produces clinical text of its own.
  - Equipment keys are Find item keys (`aed`, `naloxone`, `epinephrine`, `bleed`, `lifering`).
- **Safety rules kept:**
  - The call action renders before the description box and before any result.
  - Infant or child not breathing, and mixed urgent cases, follow `triage()` and go to the dispatcher with no card.
  - Card steps appear in emergency mode only when `isApproved(card)`; otherwise "Do this now" uses dispatcher-first wording only.
  - Self-reported symptoms never get an instruction to go and fetch equipment.
- **What "AI" means here:** the assessment is local keyword matching (`triage.js`) on the device. There is no model call, no network and no generated text. The UI calls it an "automatic check" and labels it as not a diagnosis.
- **Acceptance:**
  - `node --test tests/*.mjs` passes, including new `tests/journey.test.mjs`.
  - Browser walk-through of: possible, ambiguous, dispatcher, unclear, self-report, practice mode, denied GPS (via Find), offline.

### J2: Tutorial component ("How to use it")
- **Owner:** Claude. **Reviewer:** Codex (binding of wording to card version), team T2 (clinical sign-off).
- **Files:** new `site/tutorial.html`, `site/assets/js/tutorial.js`, `site/assets/js/tutorial-art.js`.
- **Wording binding:** tutorial text is taken from `FIRST_AID[key].steps` / `DEVICES[key].steps` at render time, never copied. Each step pairs the card's step `i` with diagram `i`. If a card's step count changes, the tutorial shows text only for steps without a matching diagram and the test fails, so a mismatch is caught in review rather than shipped.
- **Gate:**
  - Emergency mode shows a tutorial only when `isApproved(card)`. Today every card is pending, so emergency mode shows "follow the dispatcher and the device label" plus a link to the practice version.
  - Epinephrine always asks for the exact label first (the existing `DEVICES` picker).
- **Offline:** tutorial text and diagrams are inline SVG in JS modules, added to the service-worker core list. No images are fetched.
- **Find hook:** Find's selected-record card gains a "How to use it" link when it is opened from the journey (`from=help`). This is a UI-only change in `find.js`'s `detail()`, with no data or routing change.

### F1: Find and Devices (names, sharing, evidence key, map controls)
- **Owner:** Claude. **Reviewer:** Codex (aliases against the data's item keys; the share link; the offline message).
- **Base:** `claude/find-devices`, stacked on `claude/describe-journey`, which now includes #11 (`codex/fastest-reach-release-integration`).
- **Files:** new `site/assets/js/aliases.js` and `tests/aliases.test.mjs`; `find.html`, `find.js`, `devices.js`, `tutorial.js`, `map.js`, `style.css`, `sw.js`.
- **Aliases:** one list of everyday and brand names, keyed by Find item keys (test: every key exists in `icons.js`). Two-letter names such as "ER" match only exactly. Devices search and Find's new "What do you need?" box both use it. Names only: no description text goes through it.
- **Sharing:** "Share this place" on the selected record shares an OpenStreetMap link to the **equipment's mapped point only**. The starting point is never included, so the person sharing does not reveal where they are. It uses the system share sheet, then the clipboard, then shows the link to copy. The existing "Walking directions" link (which does include the start) is unchanged and is for the user's own use.
- **Evidence:** a dot-colour key under the filters, with a "What the colours mean" note. It states that no colour means verified. Facility leads stay in their own section.
- **Map:** 44 px controls on touch screens (including #11's map-detail select); on satellite imagery dots get a thicker white outline (`map.js` fires a `basemap` event from #11's select). Before #11, I also fixed a clipped "Satellite" button label; #11 replaced that button with a select, so the fix was dropped in the merge. Switching layers was checked (on the pre-#11 button) to keep the results list, numbered pins and selected record.
- **No routing or data change:** no URL parameter was added or changed. `sw.js` only gains `aliases.js` in the core list (cache `fr-v13`, one above #11's `fr-v12`), because `devices.js` imports it and would otherwise fail offline.

#### Test record for F1 (Claude, 2026-12-07)
| Check | Result |
|---|---|
| `node --test tests/*.mjs` | 52/52 (6 new alias tests) |
| Find "nar" | Suggests "Naloxone (Narcan)", announces "1 matching kind of equipment below", choosing it switches the item. "tourniquet" + Show → bleeding-control kit. "banana" → a hint with example names |
| Devices typing | narcan, defib, epi, life buoy, stop the bleed each suggest the right device and show the matched name; "xyz" + Search gives the hint. Naloxone detail now links to the practice tutorial |
| Share | Redlands, CA → nearest AED → "Share this place". In the pane, the clipboard was refused (script click), so the link was shown to copy: `openstreetmap.org/?mlat=…&mlon=…` with no start point |
| From the journey | `find.html?item=naloxone&near=1&from=help` keeps "Back to your steps", fills "Naloxone", heading "Find nearest naloxone" |
| Satellite | Before the #11 merge: DC search, toggle satellite: list (12), pins and selected record unchanged |
| Console | No script errors |

Screenshot: `research/screens/find-names.jpg`.

**Noticed in the data (Codex):** Washington's naloxone pack has 3 records, so "nearest naloxone" from Seattle's city point is 18 km away. The UI is honest about distance, but the Seattle-area extract under "Earlier extracts" may be worth folding into the state view.

### I1: Community impact and Field check
- **Owner:** Claude. **Reviewer:** Codex (the band numbers come from the same `times` and `pop` arrays as the map and the summary).
- **Base:** `claude/impact-field`, stacked on `claude/find-devices`.
- **Files:** `improve.js`, `field.html`, `field.js`, `style.css`.
- **Community impact:** "Where is it slow?" now has a table with the share of spots and the estimated people in each time band (under 4, 4 to 8, over 8 minutes). It is a text alternative to the coloured surface and uses no new calculation.
- **Field check:**
  - Three plain steps at the top: choose the spot, record what you found, export.
  - The spot can be set without clicking the map: "Use my location" (high accuracy, with the reported accuracy shown), "Use map centre", or typed coordinates.
  - A `field.html#lat,lon` link from Community impact now sets the spot even when the map cannot start.
- **Results page:** reviewed and left alone. Failed predictions are already shown as "Not passed", the calibration chart has a caption and a table, and bar charts carry their numbers as text.

#### Test record for I1 (Claude, 2026-12-07)
| Check | Result |
|---|---|
| Zurich simulation | Table: 27% / 16% / 56% of 324 spots; people 17,445 + 9,869 + 40,622 = 67,936. These match the "People in gaps" summary and the 56% headline |
| Field: typed "abc" | Explains the format |
| Field: typed "34.05560, -117.18250" | "Spot (typed): …", Add record enabled |
| Field: map centre | "Spot (map centre): …" |
| Field: my location | The pane blocks geolocation, so this showed the denial message; a granted position was not tested |

Screenshot: `research/screens/impact-table.jpg`.

**Not done from the brief:**
- Onboarding (`guide.html`) was not reworked.
- "Field check workflow" is improved on the page, but no team has used it in the field (T2).

### Service worker (Codex-owned semantics)
- Claude adds `tutorial.html`, `tutorial.js`, `tutorial-art.js`, `journey.js` to `CORE` and bumps `CACHE`.
- Network-first behaviour is unchanged. **Codex: please confirm before merge.**

## Open questions for Codex
1. `triage()` returns `dispatcher` with `cards: []` for an infant or child who is not breathing. The journey shows "Equipment: the dispatcher will tell you what to use" and no AED lookup. Is that the intended contract, or should an AED lookup for a second helper still be offered?
2. Should the journey's equipment lookup prefer facility leads off by default (current Find default)? I keep Find's default.

## Test record for J1 and J2 (Claude, 2026-12-07)

These are tests I ran. No usability participants were involved yet (T2 is still pending).

**Automated:** `node --test tests/*.mjs` → 46/46 pass (37 existing + 9 in `tests/journey.test.mjs`). Python tests were not re-run on this branch.

**Browser** (Chromium in the Claude desktop pane, 375×812 phone viewport, `python -m http.server`-style static server on localhost):

| Journey | Result |
|---|---|
| Adult "collapsed and is not breathing" | Call, "What it may be" and "Do this now" visible without scrolling. AED card with lone-rescuer line, "How to use it", "Find the nearest" |
| Mixed "heavy bleeding after a seizure" | "Which fits best?" question. Choosing bleeding narrows the plan to a bleeding-control kit |
| Unclear "he looks strange" | Asks "awake and breathing normally?". "No" → call-first + AED; "Not sure" → call-first, no lookup |
| Child "4 year old stopped breathing" | "This could be life-threatening", call-first, no equipment lookup (follows `triage()` dispatcher contract) |
| Self "throat is closing and I have hives" | Self call line, no "stay with the person", equipment says ask someone nearby to bring it |
| Empty submit | Asks for a description, says you can call without it |
| Practice mode | Practice card link and practice tutorial; call button stays simulated |
| Emergency "How to use it" (AED, naloxone) | Review gate message, link to practice version only |
| Practice tutorial AED | Age question first; 5 steps; diagram and card text agree; Back/Next/All steps/Start again; focus moves to the step text |
| Practice tutorial epinephrine | Exact-label picker first ("TWIST TO REMOVE CAP" models), "different device" → follow the label |
| Find from the journey | "Back to your steps" link; location card has "How to use it". **Denied GPS happened for real** (the pane blocks geolocation): Find showed "Location permission was denied. Enter a city or ZIP code."; manual coordinates worked |
| Return from Find | `index.html#journey` restores the plan from `sessionStorage`. The typed words are not stored |
| Offline cache | New SW cache `fr-v11` contains `tutorial.html`, `tutorial.js`, `tutorial-art.js`, `journey.js`, `triage.js`, `index.html` |
| Console | No errors on index, tutorial (3 variants), Find, First-aid, Devices. No horizontal scroll at 375 px |

### Second pass: offline, fallback, zoom, landscape (Claude, 2026-12-07)

| Check | How | Result |
|---|---|---|
| Real offline | Loaded once so the service worker cached `fr-v11`, then **stopped the local server** and reloaded | Help, the full journey ("collapsed and is not breathing" → call-first + AED card) and the practice AED tutorial with its diagram all worked from the cache. Find opened, but city search failed because the place directory and state packs are not cached (expected under the current SW; see notes for Codex) |
| "Automatic check unavailable" | Server still off; deleted `journey.js` and `triage.js` from the cache, reloaded, submitted | On the pre-#11 journey: call-first wording, stay with the person. I fixed the equipment text and a remembered failed import there. **#11 (Codex) since replaced that loader** with `assessment.js`: the rule-based first answer always renders and only `brain.js` is loaded on demand, so my fix was dropped in the merge. Open point for Codex: Chromium may remember a failed `import("./brain.js")`, so a retry after reconnecting may need a fresh URL |
| 200% zoom on a phone | Viewport 188×406 (a 375×812 phone at 200%) | **Found:** main-nav labels overlapped, the brand caused sideways scrolling, and the call button started at 353 px of 406. **Fixed:** below 360 px the nav is a 2×2 grid and the heading and call button are smaller. After the fix there is no sideways scroll and the call button starts inside the first screen. Screenshot `research/screens/journey-zoom-200.jpg` |
| Reflow at 320 px | Help with a result, practice epinephrine tutorial, Find, Devices, First-aid | No horizontal scrolling on any |
| Landscape | 812×375 | Heading and call button share the first screen. After "Get next steps", focus moves to "What it may be" with the call button still visible |
| Structure | Script scan of Help, tutorial, Find, Devices, Field check, Improve | No unnamed buttons, links or fields; one h1 per page; every diagram has `role="img"` and a label. Radio inputs are 22 px but sit inside full-size labels |

**Still not exercised:**
- A real screen reader (NVDA, VoiceOver, TalkBack). The scan above checks names and structure only, not what is announced.
- Slow-CPU throttling (the pane has no CPU throttle).
- An installed PWA update.
- Browser text-size settings. Site fonts are set in px, so a browser's default-font-size setting does not enlarge them (page zoom does). Moving `style.css` to rem is a site-wide change for both of us to agree on.

## Notes for Codex

- **Service worker:** a new version waits until every tab closes before it activates (no `skipWaiting`). Returning visitors can therefore see the old Help page for a while. Do you want an "update available" prompt? It's your call, since the SW is yours.
- `triage.js` was missing from the SW core list, so the assessment would have failed offline. Added.
- Find: `?from=help` shows "Back to your steps"; the location card always shows "How to use it" for `aed / naloxone / epinephrine / bleed / lifering`. No data, ranking or routing change.
- **Offline data:** offline, the Help journey and tutorials work, but Find cannot search because `us-places`, `us-zips`, `us-states` and the state packs are not cached. Should a small set (state boundaries, place index) be cached, or is online-only Find the intended contract?
- **Please independently verify** the assessment, equipment and gate for the cases in the table above against the same SHA. In particular, check that no unreviewed card wording can reach emergency mode, through the journey, the tutorial deep links (`tutorial.html#aed` without `practice=1`), or the restore path.

Screenshots: `research/screens/journey-1-result.jpg`, `journey-2-equipment.jpg`, `journey-3-tutorial.jpg`.

## Codex integration and independent verification

The combined release branch starts from Claude's `a023c7507001171d5a25dc56647eb5b543948e6f` in PR #10. That commit includes navigation `2701302` and PR #9 `138a49b` through `f3ca115`. The pull request targets `main` at `eea4b14`.

| Work | Owner | Interfaces and result | Next reviewer |
|---|---|---|---|
| Assessment and Help | Codex contract, Claude screens | Synchronous emergency action IDs, asynchronous local classifier, conservative pediatric and mixed-case fallback. Generic tutorials require the exact reviewed ID and version before showing steps. Explicit fictional AED, naloxone and allergy examples can still open the practice flow. Help retains only a selected fictional example for return navigation. | Claude for integration behavior, then qualified clinician for clinical release |
| Find, routing and refresh | Codex data and verification, Claude interaction | Find keeps equipment and location context. Location permission and online map tiles require a user action. Listings show per-record source, age and precision, and exclude facility leads from equipment ranking. Added 208 dated Southern California AED nodes, audited indexed coverage, and implemented immutable regional assets with staged publication and rollback. | Team for sources and field verification |
| Offline and verification | Codex | Worker `fr-v12` caches assessment, Find and tutorial dependencies. A pending upgrade activates after older tabs close. Verified cached SVG tutorials, source outage and retry, partial data, denied GPS, map/WebGL and media failure, and protected emergency paths. The team can rerun `python tests/browser_integration.py` while serving `site`. | Claude for accessibility cross-review and the team for submission |

The clarification question appears only for an unclear bystander report without a recognized emergency cue. An uncertain answer escalates without suggesting equipment. Pediatric and mixed urgent cases keep the dispatcher action and skip the question. Facility leads remain off until selected.

The sample rehearsals are separate from emergency use. No card has qualified clinical sign-off for this release. Source records and field observations remain distinct, and the legacy model study still predicts a map label. Original AED research inputs needed for full reproduction are unavailable. Field access, stock, walking times and screen-reader testing with a native assistive technology remain to be verified.

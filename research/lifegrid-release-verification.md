# Lifegrid release verification

The release candidate starts from `main` at `72ce276`. It includes the pin-overlap work in PR #15 and the imagery and 3D building work in PR #17. The local overview remains the default. Users choose when to send their viewed area to an online tile provider. Field check uses the same rule.

## Teammate work checked

- Palash's talking practice guide, published test phrases and protocols, world data, model comparisons, simulations, and visual experiments are in the ancestry of `main`. This release exercises the guide, the public research displays, and the How, Kit, and About visual features. It preserves the saved research results and protocols.
- Spondasas's Help, Devices, navigation, and equipment-viewer work is in `main`. The release verifies those pages with Claude's assessment journey, practice tutorial, aliases, community-impact table, and Field check improvements.
- Both README commits by selbee9002 are in `main`. The later commit removed the temporary note from the earlier commit.
- At the time of review, PRs #15 and #17 were the open changes beyond `main`. PR #16, the proposed rollback, was closed without merging.

## Results by feature area

| Area | What was checked |
| --- | --- |
| Help | Live call link before application modules, simulated calls, AED and naloxone examples, uncertain and pediatric escalation, delayed or unavailable local model, stored-plan bypass protection, note clearing, and the on-device speech interface using synthesized test input |
| Find and Devices | ZIP, city, coordinates, GPS allowed and denied, equipment aliases, provider stock uncertainty, equipment/source evidence, facility isolation, empty and partial results, source retry, private-note exclusion from sharing, ranked pin overlap, opt-in street/imagery and 3D building requests, and device rotation |
| Tutorials, First-aid and Guide | Deep-link clinical gate, AED age and epinephrine label selection, illustrated steps, offline steps and diagrams, legacy Help redirect, simulated dispatcher, practice reset, and media failure |
| Field check | Incomplete and valid share links, keyboard coordinate entry, stale GPS response, offline typed location, import, export, and removal |
| Improve and Results | Community-impact bands and all three analysis layers, statewide evidence views, four Results tabs and keyboard movement, published tables and original study outcomes |
| About, How and Kit | Served pages, model statistics, local Three.js scenes, the written How walkthrough without WebGL, equipment states and carousel links |
| Release infrastructure | Actual service-worker activation and cache retirement, unrelated cache retention, warm offline Find, all 12 HTML routes, source snapshots, data publication and rollback, and byte-for-byte directory and walking report regeneration |

The full Node suite passed 66 tests and the Python suites passed 12. Chromium passed the ten browser scenario groups in `tests/browser_integration.py`. No real emergency calls were made. The browser tests include WebGL and no-WebGL modes, injected service and permission failures, and desktop and mobile viewports. Use the reproducible test commands below from the repository root.

```sh
node --test
python -m unittest discover -s data_pipeline
python -m unittest discover -s model
python -m http.server 5181 --bind 127.0.0.1 --directory site
```

In another terminal with Python Playwright and Chromium installed, run:

```sh
python tests/browser_integration.py --base http://127.0.0.1:5181/
```

## What to work on next

1. **Clinical and field validation.** Get qualified review of the exact emergency guidance and illustrated tutorial versions. Follow the field protocol to verify entrances, visitor access and stock, and to time outdoor walking routes. Preserve the practice gate until review is recorded.
2. **Accessibility and device validation.** Run assisted sessions with a native screen reader and real on-device speech, including permission-denied and interruption cases. Check Safari and a low-end phone under constrained network and CPU.
3. **Continuous verification.** Add the Node, Python and Playwright suites to CI with pinned executables. Run one scheduled check against the live map providers. The deterministic browser suite verifies selection, outgoing requests and failure handling using blocked or simulated external responses.
4. **Navigation and code organization.** Keep Help, Find and Devices visible as the practical entry points. Group Improve, Results, About and the visual explanations under a research area, and give Field check a clear team-only entry link. In code, extract shared map controls and leave assessment, published evidence and research simulations in their existing separate modules. Split the browser suite by feature when it next grows.
5. **Data and offline usability.** Work with publishers in sparse areas and make the age and inventory limits visible in demos. Add a user-selected offline area download if field users need access to regional packs they have never opened.

Imported data and current equipment status still have to be verified separately from the software. The prototype's research figures and clinical review status remain unchanged.

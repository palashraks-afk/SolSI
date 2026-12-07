# Description-to-equipment handoff v1

Base `eea4b143a16de9d2bd3abc01f3f5da2653785ba9`. Codex owns the contract and regression checks. Claude owns the Help, Find, and tutorial UI. The release integration uses Claude’s journey at `a023c75`, which includes equipment evidence at `138a49b` and navigation at `2701302`. [Shared collaboration log](collaboration-log.md)

## Call and render order

1. Render the local emergency action before loading any JavaScript or asking for location. In the U.S. call 911. Elsewhere use the applicable local emergency number. The contract returns an action ID and does not infer a phone number from a location. [National 911 Program](https://www.911.gov/calling-911/)
2. Call `emergencyFirst(description, context)` and render the immediate actions before awaiting `assess(description, context)`. Keep the emergency action available when inference fails, the description is mixed, or the call to the model is delayed. Cancellation or edits should invalidate any pending result.
3. Use `assessmentStatus` to render uncertainty. Show `condition.label` as written and use `condition.reason` if helpful. Either may be absent. `undetermined` expresses missing evidence and does not clear a possible emergency. The current classifier is a prototype, English-only, and uncalibrated.
4. Only use `equipment.category` when present. `lookup: "second-helper"` keeps `stay-with-person` visible for a bystander. Open Find with the category selected using `equipmentLinks(category).find`. Wait for the user to choose Use my location or manual search. Ask separately before passing coordinates to any outside map or directions service.
5. Resolve `tutorialId` as an exact `key@version` pair in the reviewed catalog. Show immediate steps only from a record with the identical scoped clinical sign-off. If the exact device label or applicable age is unknown, keep the dispatcher guidance and let the caller read the device label to the dispatcher. `equipmentLinks(category).practice` targets a separate practice page. The practice page uses locally bundled text and equipment visuals. Claude’s illustrated tutorial uses the exact approved ID when paired with an emergency assessment. The separate practice path remains available from the tutorial's review message.

The optional `context` carries `speaker` (`self` or `bystander`), the confirmed `subjectAgeBand` of the person in need, and the exact `deviceLabel` selected from a label match. Neither an age nor a model name inferred from the description supplies this confirmation. Use the assessment in memory. Keep the original description, transcript and coordinates out of navigation URLs, logs, analytics and persistent browser storage. If practice mode is entered or exited, reset the result and clear the private fields. A deliberate copy action may place notes on the clipboard.

## Result

| Field | Values and intent |
|---|---|
| `schemaVersion` | `1` |
| `urgency` | `emergency` or `undetermined` |
| `escalation` | `call-local-emergency-now` or `call-local-emergency-if-danger` |
| `immediateActionIds` | Ordered IDs from `call-local-emergency`, `follow-dispatcher`, `stay-with-person`, `seek-medical-help-if-concerned` |
| `assessmentStatus` | `empty`, `uncertain`, `unavailable` or `possible` |
| `condition` | `null` or an object with fixed `id`, `label` and `reason` |
| `equipment` | `null` or `{ category, lookup, guidanceId }` |
| `tutorialId` | `null` or the exact approved `key@version` |

The assessor requires a supported symptom pattern and agreement from the existing local classifier. The emergency dispatcher fallback does not depend on that classifier. The first candidates are cardiac arrest, opioid overdose and stroke. Other descriptions use emergency escalation or an uncertain result. Stroke has no equipment handoff. The released guidance catalog is empty. An approved condition-to-equipment entry will need `conditionId`, `category`, the applicable age, version, provenance, and persona-specific review. An exact tutorial additionally needs the matching condition, category, age, device label and version. Qualified review covers the specific wording, steps, accessible visual, dates and source. Tests use synthetic approval objects with no instructions. No historical model assets, outcomes or frozen protocols change.

## Verification

Run `node --test tests/assessment.test.mjs` for explicit AED, naloxone, no-tool stroke, uncertain, mixed, self versus bystander, pediatric, model failure, exact-device and version-mismatch cases. These are regression fixtures. They do not measure clinical performance. The integrated launch entry exercises the same contract in the browser. Explicit fictional samples open real directory records and practice pages. Typed descriptions use the production assessment and cannot enable fictional sample routing. Qualified review and independent browser review by Claude are pending.

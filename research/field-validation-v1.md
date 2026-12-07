# Evening AED validation v1

Draft for team review before observations. This is a separate follow-up to the [original map-label protocol](../model/PROTOCOL.md) and the [field safety protocol](field-check-protocol.md). Use the original permission, privacy and equipment-handling limits. No follow-up results have been collected for this draft.

## Target and sample

The outcome is whether a daytime-confirmed AED can be reached without staff assistance during the team's first scheduled evening check, from 6 to 9 pm local time. Record the local timezone, planned dates, day types and survey boundary in the private study plan. One evening visit does not establish availability at other times.

List the eligible public places and the order for evening visits before those visits. Give each AED an opaque ID. Use the first eligible scheduled visit per device and record every skip or uncertain outcome. Observe only from permitted areas. Set area labels and cluster codes in advance, grouping devices that share a property, campus or access policy into the same cluster. Keep a count of surveyed sites where no AED was found. Make clear that a local convenience sample does not estimate national coverage.

Select daytime-confirmed AEDs whose source did not list hours, plus confirmed devices that had no map record. Retain their mapped/unmapped status in the private study log, along with the counts by area. Any follow-up with a different eligibility rule needs a separate protocol.

## Lock before the first evening visit

- Freeze the model code and its dated training snapshot, the exact prediction version and all scores. Use the frozen OSM model as a transfer score for this first study. Interpret its value as a historical `24/7` model score, then measure its performance for the evening target.
- Compare the model with a constant equal to the training-set positive fraction and the indoor rule's training-set rates. Score all three using only the daytime features recorded before the evening visit. Use 0.5 as the constant method's classification threshold and use model and indoor-rule thresholds chosen on development data. Use the indoor rule's original fallback for unknown indoor status. If the frozen model or its baseline rates cannot be reconstructed, report descriptive observations and leave model comparison pending.
- Exclude hours and evening findings from prediction features. Any new calibrated version requires an independent development set of field outcomes. Fit calibration and choose thresholds there, leave whole sites and access groups out of training for validation, and rerun on a fresh held-out cohort. Save the evidence and timezone before proposing a time-specific estimate.
- Keep the prediction manifest private. Log its SHA-256 and the UTC lock timestamp in the team's dated record before collecting any evening outcomes. Keep predictions hidden from evening observers where feasible. The scorer verifies that the manifest matches the logged digest. The team log provides the timing evidence.

## Outcomes and analysis

| Status | Meaning |
| --- | --- |
| `yes` | Observed reachable without asking anyone. |
| `staff` | Staff assistance or permission was required. |
| `locked` | The cabinet or required access was observed locked or closed. |
| `missing` | The documented AED was confirmed absent after an allowed check. |
| `uncertain` | The team could not establish one of the above outcomes. |
| `skipped` | The scheduled check did not happen. Record the reason privately. |

Score `yes` as 1 and `staff`, `locked`, and `missing` as 0. Use paired Brier score on the common set of resolved outcomes, with the indoor rule as the primary comparator and the flat guess as the second. Report positive gains as lower model error. Report balanced accuracy only when both classes occur, and calibration by fixed-width 0.2 bins. Use 2,000 paired bootstrap resamples of whole site/access clusters for percentile intervals when at least 10 scored clusters are available. Treat this threshold as a reporting floor. Report planned and scored counts by area, the number of independent clusters and all missing outcomes. Examine missingness and avoid generalizing a small, geographically concentrated or selectively observed sample.

## File contract and commands

Use private UTF-8 JSON. The browser's Field check export lacks a stable device ID for this join. Assign IDs in the private team log and transcribe outcomes by known ID. The scorer rejects unknown and duplicate IDs. Use aggregate results for the dashboard and keep exact coordinates, notes, private site IDs and raw exports out of published artifacts.

A synthetic prediction manifest with one intentionally made-up row looks like this.

```json
{
  "prediction_version": "synthetic-example",
  "thresholds": {"flat": 0.5, "indoor_rule": 0.5, "model": 0.5},
  "sites": [
    {
      "id": "example-1",
      "region": "Example area",
      "cluster": "example-block",
      "scores": {"flat": 0.49, "indoor_rule": 0.2, "model": 0.3}
    }
  ]
}
```

The corresponding synthetic observation file would be `[{"id":"example-1","status":"locked"}]`. Leave an unresolved ID absent only until it is reconciled. The scorer reports it as unrecorded.

```sh
# Before evening observations
sha256sum predictions.json

# After the observation collection window closes
python model/score_field.py predictions.json observations.json \
  --expected-sha256 PASTE_THE_PREVIOUSLY_LOGGED_HASH > field-results.json
python -m unittest model.test_score_field
```

For U4, the v1 result identifies the evidence as `evening_field_observations`, reports the outcome counts and three sets of metrics, and links the analysis to its prediction version and digest. A null metric or interval indicates insufficient eligible evidence. Treat zero observations as an empty state. Display field scores alongside the original research with their own outcome label and sample size.

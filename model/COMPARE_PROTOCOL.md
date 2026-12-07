# Model comparison: written before the new records were looked at

This does **not** replace PROTOCOL.md. H1 to H3 stay as they came out. This is a second, separate study.

## Question

Given far more training data, which method best estimates whether a defibrillator is listed as open 24/7
when its record does not say, and does the winner hold up on records nobody here has used?

## Data

- **Seen pool:** every record with opening hours already downloaded for the first study.
- **Fresh set:** records with opening hours in the new world download whose OpenStreetMap id is not in
  the seen pool. They are mostly regions the earlier download failed to fetch, plus newly added devices.
  They are not a random sample of the world.
- Label: opening hours exactly "24/7" is 1, anything else 0. Hours are removed from all text inputs.

## Choosing (seen pool only)

- 5-fold cross-validation. Whole 2-degree map squares stay together.
- Neighbour features (what nearby devices list) use labels from the training folds only, never the record itself.
- **Chosen model: lowest Brier score** (the planner uses probabilities). Within 0.002, the simpler one wins.
- Balanced accuracy uses a cut-off picked on the training folds.

## Candidates

Flat guess; indoor rule; the first study's frozen model; logistic regression on tags; on tags and words;
naive Bayes on words; nearest neighbours by place only; random forest; extra trees; histogram gradient
boosting; XGBoost on tags and place; XGBoost on tags, words and place; logistic on tags, words and place;
a small neural network; an average of the three best.

## Confirmation (fresh set, run once)

Every candidate is trained on the whole seen pool and scored. The claim "the chosen model is better" is
made only if, on the fresh set, with 95% intervals from resampling whole 1-degree squares:

1. its Brier score is lower than the flat guess (interval of the difference above zero), and
2. its Brier score is lower than the indoor rule (interval above zero).

Balanced accuracy and AUC are reported for all, including where the chosen model is not best.
The flat guess uses the seen pool's share of 24/7. United States records are also reported on their own.

## Limits stated in advance

A listed "24/7" is a volunteer's claim, not a checked door. Mapping habits differ between countries.
Neighbour features will not help where nothing nearby is mapped.

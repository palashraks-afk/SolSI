# Test protocol (written before the new data was used)

Question: does a trained model help guess whether a mapped defibrillator is listed as open 24/7,
and does that help choose which one to try?

## Data split

- **Development set:** records inside the five city boxes used in the first round
  (London, Berlin, Amsterdam, Zurich, Copenhagen). All model choices are made here.
- **Confirmation set:** every other labelled record downloaded afterwards. It is scored once, with
  the model frozen. No model has been trained or evaluated on it when this file was committed.

## Predictions to test

1. **H1 (overall):** the frozen model beats the rule "indoor means limited hours" in balanced accuracy
   on the confirmation set by at least 2 points, and the 95% interval (bootstrap over 1-degree map
   cells) for the difference is above zero.
2. **H2 (where the rule is blind):** for records with no `indoor` tag, the model has a lower Brier score
   than the rule, with the 95% interval for the difference above zero.
3. **H3 (decisions):** in the route simulation on confirmation-set places, using the model's
   probabilities gets a device sooner than using the rule's, with the 95% interval above zero.

## Rules

- The decision threshold is chosen on training data only.
- Opening hours, and words that restate them, are removed from every input.
- All three results are reported, whether they pass or fail.
- Anything tried after seeing confirmation results is labelled exploratory.

## Frozen model (chosen on development data only)

Character n-grams of the location text plus tag features ("text"), logistic regression, C = 2.0.
Development cross-validation: balanced accuracy 0.900 (rule 0.861), AUC 0.960 (0.821), Brier 0.073 (0.114).
Training for the confirmation test uses development records only.

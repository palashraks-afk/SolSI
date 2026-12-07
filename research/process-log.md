# Process log: what went wrong and what changed

Dated by the project history. Written by Claude (an SI tool) from the work done in session; the team should add its own entries.

1. **Many ideas dropped.** Earlier candidates were set aside as already built, too narrow or untestable. See [idea-log.md](idea-log.md).
2. **First model lost.** On 1,559 records from five cities, "indoor means limited" scored 86.1% balanced accuracy and our first model 78.7%. We reported that.
3. **Rebuilt on development cities only.** Adding the words describing where a device sits gave 90.0% in cross-validation on the same cities.
4. **Rules locked first.** The protocol, then the chosen model, then the test code were committed before the new regions were scored.
5. **The main prediction failed.** On 66,431 unseen records the gain was +3.1 points and the interval crossed zero. The city-trained model did not travel.
6. **A pass that is not a win.** The second prediction passed, but afterwards we saw that a flat guess beats both the model and the rule on those records. The prediction compared against too weak an opponent.
7. **Overconfidence.** The model's highest scores were right far less often than claimed, so the Find page now holds estimates for unlisted devices at 75% or below.
8. **Looked again, labelled as such.** Training on many regions ranks devices much better (AUC 0.86 against 0.75 when a whole region is left out) but hard yes-or-no calls beat the rule in only 4 of 13 regions.

9. **From finding to fixing.** Added "what to check" and "what to open". The checking order passed a test written first, by only about 2 seconds. We report the size.
10. **A teammate changed the front page.** Emergency help now comes first and the pitch moved to About. New work was built on that change.

11. **Searched for a better model.** 14 methods on 67,990 records, rules first. A location-aware logistic model won. Only 165 fresh records were left to confirm it, and it was not the best on those.
12. **Our own bugs.** The first comparison run crashed on a wrong column count before giving any result. The Find page had counted two people at one door as two separate chances, which flattered the habit we compare against.
13. **A redesign we threw away.** A neo-Swiss look removed five older effects. The team disliked it, so the original design was restored; the data and model work stayed.

## What we would do next

- Pre-register a new test of the many-region model on records added to the map after today.
- Add a no-skill guess to every comparison from the start.
- Collect field observations, since listed hours are not the same as an unlocked door.

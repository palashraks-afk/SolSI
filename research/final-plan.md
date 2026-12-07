# Fastest Reach: final plan (written 2026-12-06)

**One line:** in an emergency, show the lifesaving help you can actually reach, in the order to try it.

**Status (updated 2026-12-06):** the item types and the extra cards below are now built, plus a new Improve page (now, check, fix). The model is still for defibrillators only.

## 1. What it covers

### A. Items you fetch or go to

| Item | Emergency | On the map, world | In the US | On the site |
|---|---|---|---|---|
| Defibrillator (AED) | Cardiac arrest | 181,299 | 2,940 | Yes, with model |
| Naloxone | Opioid overdose | 6 box points + 6 vending | 4 + 6 | Yes |
| Epinephrine pen | Severe allergy | none in the tags checked | none | Yes, empty until recorded |
| Bleeding-control kit | Heavy bleeding | 316 | 5 | Yes |
| First-aid kit | Minor injury | 1,282 | 129 | Yes, no model |
| Fire extinguisher | Small fire | 21,517 | 1,027 | Yes, no model |
| Life ring | Person in water | 16,850 | 303 | Yes, no model |
| Emergency phone | No mobile signal | 74,711 | 10,340 | Yes, no model |
| Emergency room entrance | Any serious emergency | 4,197 | 389 | Yes, no model |
| Pharmacy | Naloxone without a prescription, if stocked | 445,559 | 20,601 | Yes, no model |

Counts are OpenStreetMap tag counts from taginfo on 2026-12-06. A pharmacy count does not show what it stocks.

Left out on purpose: fire hydrants (for firefighters), and map "shelters" and drinking water (not emergency equipment as tagged).

### B. Emergencies with no object to fetch (steps and "call 911" only, built)

Stroke, choking, seizure, heat stroke, burns, drowning, poisoning. Each needs a named source and instructor review before it goes on the site.

### Honest limit

The model was trained and tested on **defibrillators only**. Almost none of the other item types list opening hours, so there is nothing to train or test on. For them the site uses listed hours, what the team saw, and the route planner, and must say so on screen.

## 2. What is lacking, and the fix

| Lacking | Hurts | Fix | Who |
|---|---|---|---|
| Main model test failed (+3.1 points, interval crosses zero) | SI solution, SI validation, Fit | Keep the failure. Test again on fresh field observations, rules written first | Team collects, Claude analyses |
| No real-world check at all | Impact, Novelty, SI validation | Field check (section 3) | Team |
| Around Redlands almost nothing is mapped (0 defibrillators in the box checked) | National challenge, Impact | Turn it into the finding: survey public places and count what exists but is unmapped | Team |
| Only 92 US or Canada records in the test | National challenge | Say it plainly; field data adds a small US sample | Both |
| PulsePoint already maps these items | Originality, Uniqueness | Lead with what it is built around: the doubt about access, the search order, the two-helper split. Compare side by side | Team checks PulsePoint, Claude writes |
| First-aid cards not reviewed | Safety | Certified CPR or first-aid instructor reviews every card | Team |
| Nobody outside has used it | Process, Safety | 5 or more people try set tasks; record time and mistakes; fix | Team |
| No video | Video | Script, record, edit | Team, Claude helps script |
| Claude did most of the building | Process and learning | Each member owns a part, can explain it, and writes their own log entries | Team |

**Adding more item types will not raise the scores much by itself.** It makes the story wider. The field check, review and user testing are what move them.

## 3. Field check, adjusted for an unmapped town

Write this change into field-check-protocol.md before the first visit.

1. List public places before going: library, city buildings, gyms, shopping centres, schools (with permission), parks.
2. Daytime visit: record each item found, where it is, and indoor or outdoor.
3. Before the evening visit, save the model's and the rule's estimate for each defibrillator from those notes.
4. Evening visit: record reachable, ask staff, locked or not there.
5. Compare. Report the count however small it is. Aim for 30 or more defibrillators; fewer cannot settle anything.

Do not open cabinets, take or test equipment, or enter restricted areas.

## 4. Calendar

| Date | Do |
|---|---|
| Dec 7 | Office hours, 4 PM Pacific: ask if this fits Trailblazer. Start registration |
| Dec 8 | Update the field protocol; ask an instructor to review; get parent permission |
| Dec 9 to 13 | Field visits |
| Dec 9 to 12 | Team reads every new card and source |
| Dec 13 to 15 | Instructor changes; user testing |
| Dec 16 | Analyse field data once; update Results |
| Dec 18, 2 PM | Registration closes (finish well before) |
| Dec 19 to 21 | Video and written answers, including SI disclosure |
| Dec 22 | Submit, one day early |
| Dec 23, 2 PM | Deadline |

## 5. Scores

Newer scores and a fuller gap list are in [gap-analysis.md](gap-analysis.md).

These are Claude's estimates, not judges' scores. "If done" assumes every fix happens **and** the field check shows something useful.

| Criterion | Now | If done |
|---|---|---|
| Impact | 8.5 | 9 |
| Creativity | 9 | 9 |
| Novelty | 9 | 9 |
| Fit to the brief | 8 | 8.5 |
| Scientific rigor | 9.5 | 9.5 |
| Depth of real data | 9.5 | 9.5 |
| Feasibility | 9 | 9 |
| Profile fit (biomedical) | 8.5 | 8.5 |
| Visual and interactive | 9 | 9 |
| Technical depth | 9 | 9 |
| Uniqueness | 9 | 9 |
| **Mean** | **8.9** | **9.0** |

| Rubric | Now | If done |
|---|---|---|
| Standard | 89 | about 91 |
| Trailblazer | 86 | about 89 |

Novelty and uniqueness rose half a point for the checking order. It is a known method (value of information) applied to a new job, its tested gain is about 2 seconds, and the searches were limited. The eleven first-aid cards are still unreviewed, which is now a bigger safety gap than before. Scores assume a good video that does not exist yet. Trailblazer also has two pass/fail items, originality and national reach, and both remain risks.

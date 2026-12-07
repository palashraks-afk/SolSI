# "Check first" test: written before it was run

**Question.** If a team can only walk over and check a few defibrillators, does choosing them by how much
the answer would change the search plan beat simpler ways of choosing?

**Honesty note.** This is a new method tested on records we have already used for H1 to H3. It is a
simulation, and it is not a fresh confirmation set. The frozen model is reused unchanged (trained on the
five development cities only).

## Setup

- Places: map cells (1 degree) outside the development cities with at least 20 devices that list hours.
  If a cell has more than 150, a random 150 are used (seed 21). At most 60 cells (largest first).
- Truth at night: "24/7" can be taken, any other listed hours cannot.
- The planner does not see hours. It sees the frozen model's estimate, held to 0.03 to 0.75 as on the site.
- Callers: 200 per cell for scoring, each within 400 m of a random device (seed 22). A separate set of
  200 callers per cell (seed 23) is used for choosing, so the choice cannot see the scoring callers.
- Planner: one helper, same planner as `route.py`.
- Budget: check 10% of the cell's devices, rounded up. A checked device's estimate becomes the truth (1 or 0).

## Ways of choosing

1. **Value of checking** (ours): for each device, the average drop in expected time, over choosing callers,
   from learning its answer: `E(now) - [p * E(if open) + (1 - p) * E(if shut)]`. Highest first, chosen
   all at once.
2. Most uncertain: estimate closest to 0.5.
3. Busiest spot: the device that is among the six nearest for the most choosing callers.
4. Random (average of 10 random choices).
5. No checking.

## Measure and decision

Real seconds until a device is back under the truth, averaged over scoring callers, then over cells with
equal weight per caller. 95% interval by resampling whole cells (2,000 rounds).

**The claim "Value of checking is better" is made only if it saves time against both Random and Busiest
spot with the lower end of each interval above zero.** Anything else is reported as not shown.
Run once. Whatever comes out goes on the website.

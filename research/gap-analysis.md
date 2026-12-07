# Where Fastest Reach is lacking, and how to fix it (2026-12-06)

Scores are Claude's estimates, not judges' scores.

## The gaps, biggest first

| # | Lacking | Evidence | Hurts | Fix | Who | By |
|---|---|---|---|---|---|---|
| 1 | Nothing checked in the real world | "24/7" is a volunteer's claim, and devices that list no hours may differ from those that do | Impact, validation, Safety | Field check of 30 or more defibrillators, estimates saved first | Team | Dec 13 |
| 2 | Weak in the United States | 92 labelled US or Canada records; model 67% balanced accuracy against 73% for the rule | National challenge, Trailblazer | Say so; add field observations; map what you find in your own town | Team | Dec 13 |
| 3 | Fresh test is tiny | 165 records, 2 from the US | SI validation | Use the field check as the fresh test | Team | Dec 16 |
| 4 | Emergency number is 911 only, but the map is worldwide | Every page says call 911 | Safety | Say the tool is US-focused, or show sourced local numbers per country | Claude, team decides | Dec 10 |
| 5 | Eleven first-aid cards unreviewed | Seven cite a general encyclopedia | Safety | Certified instructor reviews every card; remove any not reviewed | Team | Dec 14 |
| 6 | Nobody outside has used it | No user test | Process, Safety | Five or more people, set tasks, time and mistakes, then fixes | Team | Dec 15 |
| 7 | No video | None | Video | Script, record, edit | Team, Claude helps | Dec 21 |
| 8 | Time gains are small and simulated | 6.7 s over the rule; check-first 1.9 s | Impact | Real walking routes in one pilot area; show how results move when speed and detour change | Claude | Dec 12 |
| 9 | "What to open" untested, no population data | Every spot counts the same | Impact, rigor | Weight spots by census population in one US area | Claude | Dec 12 |
| 10 | Claude did most of the building | Disclosed | Process and learning | Each member owns a part, can explain it, and writes their own log | Team | Dec 22 |
| 11 | PulsePoint and placement research are close | See About page | Originality, Uniqueness | Claim only the doubt-aware search order and what-to-check ranking; show a side-by-side | Team and Claude | Dec 15 |
| 12 | Middle estimates are shaky | On fresh records, devices guessed near 75% were listed 24/7 in 3 of 7 | Safety | Keep the 75% ceiling; do not show more precision than this | Done | - |
| 13 | Several unmerged branches | Teammates also pushing, plus a ChatGPT roadmap | Feasibility | Agree who merges what, this week | Team | Dec 8 |

## What the model search found

- 14 methods, 67,990 records, whole 2-degree squares held out. Rules and code committed first.
- Chosen: logistic regression on tags, words and location. Brier 0.085 (rule 0.237, flat guess 0.256), balanced accuracy 88.8% (rule 65.0%).
- On 165 fresh records it passed its rule, but "average of three" and "tags and words" scored lower there. We did not switch.
- Weak in Asia (54% balanced accuracy) and the US and Canada (67%).
- The "nearby devices only" baseline had nothing nearby to use under this split, so it says nothing either way.
- The first study's failed prediction (H1) is unchanged and still reported.

## Scores now

| Criterion | Score |
|---|---|
| Impact | 8.5 |
| Creativity | 9 |
| Novelty | 9 |
| Fit to the brief | 8.5 |
| Scientific rigor | 9.5 |
| Depth of real data | 9.5 |
| Feasibility | 9 |
| Profile fit (biomedical) | 8.5 |
| Visual and interactive | 9 |
| Technical depth | 9 |
| Uniqueness | 9 |
| **Mean** | **8.95** |

Standard about 90, Trailblazer about 87, both assuming a good video that does not exist yet. Originality and national reach are pass/fail for Trailblazer and remain risks. Gap 1 is the one most able to move Impact, and so the mean, past 9.

## Effects used, and where

| Page | Effect | Why | Reel |
|---|---|---|---|
| All | Neo-Swiss look: one grotesk, hard grid, one red, grain | Reads like emergency signage | Dgdfuk5BPBZ, DgNmTzKSNAB |
| Help | Step ticks with a progress bar, small press bounce. Nothing else moves | Progress pulls people to finish; calm on the emergency path | DgS9yN3SEMA, DgYO7KYRrdQ |
| Find | Route draws itself; retry button on failure | Shows the order to follow | DgYO7KYRrdQ, DgQVFa-RMeZ |
| Improve | Each layer opens in a growing circle; count-up | Marks that the question changed | DgYO7KYRrdQ |
| About | Rising letters, liquid night reveal, dots that become the world, count-up | The data is the picture | DgS-GIaSB0z, Dgdf7OCBXHL |
| How | Camera flies down the street (kept) | One story, one scroll | DgS-GIaSB0z, Dgdf7OCBXHL |
| The kit | Foil cards that tilt with a light sweep; 3D flip (kept) | Four items, each a card | Df7mTtgxcId |
| Results | Bars that draw in, rising headline | Comparison is the point | DgYO7KYRrdQ |
| Field check | New record pops in | Confirms it saved | DgYO7KYRrdQ |

Left out: glitch, screen shake and burst (alarming on an emergency tool); particle burst-apart, gravity grid, bookshelf and vinyl shelf (decoration with nothing to explain); 3D scan dust, shader effects and text-wrapping libraries (heavy downloads). Removed from the old site: the knock-about cross pile, the card ring, the particle device, the cursor swarm and the tile tunnel.

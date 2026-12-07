# Field check protocol (not yet carried out)

Write any change to this file before the first visit, and keep the history.

## Question

When the map does not give opening hours, how often can the device actually be reached in the evening, and does the model's estimate sort reachable from unreachable better than "indoor means limited"?

## Sample

1. Pick one area the team can safely cover, and list every mapped defibrillator in it that has no `opening_hours` tag.
2. Record the model's estimate and the rule's estimate for each one before visiting.
3. Visit in random order. Do not skip devices because they look hard.
4. If the map lists very few devices, widen the area and say so. Also record devices found that are not on the map.

## Do not use the "What to check" list to pick this sample

That list is chosen to change search plans, not to be a fair sample, so accuracy measured on it would be biased. It is fine for extra visits afterwards. Record those separately.

## At each place

- Visit between 6 pm and 9 pm, in pairs, with an adult's permission.
- Do not open a cabinet, take or test a device, enter a restricted area, or trigger an alarm.
- Do not photograph people. Photograph only the device or the locked door, from a public place.
- If someone asks, say it is a student project and leave if asked.
- Record one of: reachable, ask staff, locked, not there. Note the time.

## Analysis, fixed in advance

- Primary: Brier score of model and of rule against "reachable without asking anyone".
- Secondary: share of places in each of the four outcomes.
- Report the number visited, the number skipped and why.
- With a few dozen places the interval will be wide. Report it and do not claim a win it cannot support.

## Sharing

Export from the Field check page. Add corrections to OpenStreetMap only for facts a team member saw, following OpenStreetMap's contribution rules.

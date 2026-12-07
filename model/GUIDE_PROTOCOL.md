# Guide understanding test (written before the guide's model existed)

**Question.** When someone types or says what is happening, does the guide open the right card, ask instead, or open a wrong one?

**Test phrases.** `model/guide_test.json`: 5 phrases for each of 20 emergencies and 15 phrases that fit none. Saved in the project history before any training phrase or model code was written. The model never trains on them.

**Compared.** (A) keyword rules only. (B) the guide: safety rules, then a small naive Bayes text model, asking when unsure.

**Scored once.** For each: right card first; asked while offering the right card; asked without it; wrong card opened without asking.

**Pass rule.** B passes if it opens a wrong card for at most 5 of the 115 phrases AND gets more phrases right than A.

**Limits, stated in advance.** One writer (an SI tool, Claude) wrote both the test and training phrases, so this is weak evidence and likely optimistic. Real speech in panic, other languages and speech-recognition errors are not tested. A test with phrases written by people outside the team is still needed.

## Result (scored once, saved in site/data/guide.json)

| 115 phrases | Right outright | Asked, right card offered | Asked, not offered | Wrong card opened |
|---|---|---|---|---|
| Keyword rules only | 59 | 1 | 45 | 10 |
| Guide | 67 | 43 | 4 | 1 |

Passed by the rule above. Not tuned afterwards. Honest reading:
- The cue words and training phrases were written after the test phrases, by the same writer who therefore knew them. The numbers are optimistic.
- The text model alone was weak (leave-one-out on its own training phrases: 57 of 197), so most of the safety comes from the rules and from asking.
- One change after scoring: none to the model. Page layout only.

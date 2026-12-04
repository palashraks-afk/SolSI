# SolSI

Research for a Presidential Super Intelligence (SI) Challenge entry. SI is the challenge's term for AI.

## Status

**Planning only. Nothing is built and no chatbot has been tested.**

The current candidate idea is **Second Pill**: test whether chatbots recognize or encourage *prescribing cascades* (a side effect mistaken for a new illness and treated with another medicine), then test whether a safety check helps. It has not been confirmed as the final project.

This is not medical advice. Do not start, stop or change a medicine based on anything here.

## What is here

| File | Contents |
|---|---|
| [research/second-pill-trailblazer-research.md](research/second-pill-trailblazer-research.md) | Statistics, prior work, national reach, solution, test plan, scores |
| [research/idea-log.md](research/idea-log.md) | Other ideas considered and why they were set aside |
| [research/scripts/](research/scripts/) | One-off search and data-check scripts, kept as a record |

## SI disclosure

Claude (made by Anthropic), an SI tool, suggested the ideas, ran the searches, wrote the scripts, wrote these documents and assigned the scores. The scores are planning estimates, not judges' scores. Team members should read the original sources, do their own project work, and disclose this help in any submission.

## About the scripts

They are exploratory, not a finished tool. Some only run after another script has downloaded a file, some use keyword matching that gives rough counts, and some had errors that were fixed in a later script. Do not quote their output as verified results. Downloaded papers, letters and datasets are not included.

## Branch: fastest-reach-site

The current project idea is **Fastest Reach**: estimate which defibrillator can actually be reached, and in what order helpers should try.

Run the site locally:

```
python -m http.server 5178 --directory site
```

Then open http://localhost:5178. The pages load 3D and map libraries, fonts and map tiles from the internet.

Rebuild the numbers (download OpenStreetMap records into a folder first):

```
python model/train.py <data folder>
python model/route.py <data folder>
```

### Results so far (early, a few European cities only)

- Labelled records: 1,559, in 7 map cells. Not representative of the United States.
- **The trained model does not beat a simple rule.** "Indoor means limited hours": 86.1% balanced accuracy. Model: 78.7%.
- In a simulation with stated assumptions, planning the search order saved about 21 s over nearest-first, and splitting two helpers about 44 s over sending both to the nearest. The indoor rule used with the same planner did as well as the model (difference -1.7 s, 95% interval -5.9 to 2.7).
- Nothing here has been field verified or used in an emergency.

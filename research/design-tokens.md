# Design tokens (work order U1)

The look follows the shared visual reference, `research/visual-reference.webp`. Tokens live in `site/assets/css/style.css`. Use a token, not a new hex value.

| Token | Value | Use |
|---|---|---|
| `--primary` | #0F766E | Main actions, active nav, chosen options, the recommended route |
| `--open` / `--open-soft` | #15803D / #DCFCE7 | "Likely reachable", listed 24/7 |
| `--unknown` / `--unknown-soft` | #D97706 / #FEF3C7 | Uncertain or no hours listed. Not for text |
| `--action` / `--red-soft` | #DC2626 / #FEF2F2 | Call 911, the prototype notice, the nearest-first route |
| `--shut` | #64748B | Limited hours, likely locked |
| `--paper`, `--paper-2`, `--surface` | #FAF7F2, #F2EDE4, #FFFFFF | Page, quiet panel, card |
| `--ink`, `--ink-2`, `--line` | #0F172A, #475569, #E6DFD3 | Text, secondary text, borders |
| `--r-s`, `--r-m`, `--shadow` | 10px, 16px | Control and card corners, card shadow |
| `--tap` | 44px | Minimum control height |

Type: Inter for everything; headings 700 with tight tracking; numbers use tabular figures.

Rules
- Teal is for doing, red is for calling. A red button is only for an emergency call.
- Device state is never colour alone: pills say "Likely reachable", "Uncertain" or "Likely locked" with the percentage, and the panel says where the record came from (reported, field-observed or unknown) and that it is not verified or live.
- Routes on the map are straight lines and say so.
- One `h1` per page. Pages carry a Demo, Research or Team tool label (`KIND` in `shell.js`).
- Motion stops under `prefers-reduced-motion`. `tests/design.test.mjs` checks text contrast.

Left out of the reference on purpose
- 3D buildings and the 3D map button: no licensed building data yet (work order U3).
- "Start navigation": the site does not navigate anyone.
- Coverage numbers like "population in gaps": no population data yet (A1 / U6).
- The neat calibration line: the real model was overconfident, and the chart shows that.

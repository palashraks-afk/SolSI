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

Maps
- One map library on every page: MapLibre GL with OpenFreeMap vector tiles (`site/assets/js/map.js`). Zoom is continuous, so points, lines and the coverage surface scale smoothly instead of jumping between zoom levels.
- 3D buildings come from the OpenMapTiles `render_height` field and rise in between zoom 14 and 15.2. The 3D / 2D button tilts the camera.
- Routes grow along the line (`line-gradient`), stops drop in one after another, and the person needing help pulses. Teal is the plan, purple the second helper, dashed red the nearest-first route.
- Coverage is a smooth surface (a resampled image), not squares: green under 4 min, amber 4 to 8, red over 8. "Show where people live, in 3D" adds WorldPop population bars.

Motion
- Page changes cross-fade (View Transitions). Sections rise in as they scroll into view; content is never hidden when scripts are off.
- Numbers count up, the calibration line draws itself, bars grow. Buttons lift slightly on hover and press in on click.
- All of it stops under `prefers-reduced-motion`, including map camera moves.

Left out of the reference on purpose
- "Start navigation": the site does not navigate anyone. It offers an outside walking-directions link for a second person.
- The neat calibration line: the real model was overconfident, and the chart shows that.
- Per-band uncertainty intervals on the calibration chart: none were saved.

# Design tokens (work order U1)

Defined in `site/assets/css/style.css`. Use a token, not a new hex value.

| Token | Use |
|---|---|
| `--paper`, `--paper-2`, `--surface` | Page, quiet panel, raised card |
| `--ink`, `--ink-2` | Text, secondary text |
| `--line` | Borders and dividers |
| `--action` | Red fill behind white text: call, warning, failed |
| `--red` | Decoration only (logo, accents, large display type). Not behind small white text |
| `--red-d` | Red text on paper |
| `--open`, `--unknown`, `--shut` | Device state. Always pair with words, not colour alone. `--unknown` is not for text |
| `--r-s`, `--r-m` | Corner radius: controls, cards |
| `--tap` | Minimum control height, 44px |
| `--display`, `--body`, `--mono` | Headings, text, numbers and labels |

Rules: one `h1` per page; header pages carry a "Demo", "Research" or "Team tool" label (`KIND` in `shell.js`); motion must stop under `prefers-reduced-motion`; `tests/design.test.mjs` checks text contrast.

Not yet done: older rules still use literal hex values and radii; maps and 3D scenes set colours in JavaScript; no screen-reader or real low-end device test.

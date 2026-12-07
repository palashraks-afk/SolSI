// Text colours must meet WCAG AA (4.5:1) against the surfaces they sit on.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../site/assets/css/style.css", import.meta.url), "utf8");
const token = n => { const m = css.match(new RegExp(`--${n}:\s*(#[0-9A-Fa-f]{6})`)); assert.ok(m, `token --${n}`); return m[1]; };
const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).reduce((s, c, i) => s + c * [.2126, .7152, .0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

test("text token pairs meet WCAG AA", () => {
  const white = "#FFFFFF";
  for (const [fg, bg] of [["ink", "paper"], ["ink", "paper-2"], ["ink-2", "paper"], ["ink-2", "paper-2"], ["red-d", "paper"], ["red-d", "paper-2"], ["red-d", "red-soft"], ["primary", "surface"], ["primary", "paper"], ["primary", "primary-soft"]])
    assert.ok(ratio(token(fg), token(bg)) >= 4.5, `${fg} on ${bg}: ${ratio(token(fg), token(bg)).toFixed(2)}`);
  for (const bg of ["action", "open", "shut", "primary", "primary-d"])
    assert.ok(ratio(white, token(bg)) >= 4.5, `white on ${bg}: ${ratio(white, token(bg)).toFixed(2)}`);
});

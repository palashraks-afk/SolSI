// Scored once, as written in GUIDE_PROTOCOL.md. Run: node model/guide_eval.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { understand, cues } from "../site/assets/js/brain.js";
const out = new URL("../site/data/guide.json", import.meta.url);
if (existsSync(out)) { console.log("Already scored; not running again."); process.exit(0); }
const test = JSON.parse(readFileSync(new URL("guide_test.json", import.meta.url)));
const blank = () => ({ right: 0, asked_with: 0, asked_without: 0, wrong: 0 });
const rows = { rules: blank(), guide: blank() }, misses = [];
for (const [want, phrases] of Object.entries(test)) for (const p of phrases) {
  // A: keyword rules only. One hit opens it; several ask; none asks.
  const hit = cues(p), A = rows.rules;
  if (want === "none") hit.length === 1 ? A.wrong++ : A.right++;
  else if (hit.length === 1) hit[0] === want ? A.right++ : A.wrong++;
  else hit.includes(want) ? A.asked_with++ : A.asked_without++;
  // B: the guide.
  const u = understand(p), B = rows.guide;
  if (want === "none") u.sure ? B.wrong++ : B.right++;
  else if (u.sure) u.top === want ? B.right++ : B.wrong++;
  else u.choices.includes(want) ? B.asked_with++ : B.asked_without++;
  if ((u.sure && u.top !== want) || (want !== "none" && !u.sure && !u.choices.includes(want))) misses.push({ phrase: p, want, got: u.sure ? u.top : "asked: " + u.choices.join(", ") });
}
const n = Object.values(test).flat().length;
const passed = rows.guide.wrong <= 5 && rows.guide.right > rows.rules.right;
writeFileSync(out, JSON.stringify({ n, ...rows, passed, misses }, null, 1));
console.log(JSON.stringify({ n, ...rows, passed }, null, 1)); console.log(misses);

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../site/" + path, import.meta.url), "utf8");

test("Help, Find and How to use skip the scroll fade-in", () => {
  const shell = read("assets/js/shell.js");
  const calm = shell.match(/const CALM = new Set\((\[.*?\])\)/)[1];
  for (const page of ["index.html", "find.html", "first-aid.html"]) assert.ok(calm.includes(`"${page}"`), page);
  assert.match(shell, /if \(!still && !CALM\.has\(current\)\) reveal\(\);/);
});

test("no buttons follow the cursor", () => {
  const everywhere = read("assets/js/reel.js").match(/function everywhere\(page\)\{([\s\S]*?)\n\}/)[1];
  assert.doesNotMatch(everywhere, /^\s*magnetic\(\);/m);
});

test("Find shows the nearest pin and route lines without waiting", () => {
  const find = read("assets/js/find.js");
  const delays = [...find.matchAll(/--d:\$\{([^}]*)\}ms/g)].map(m => m[1]);
  assert.ok(delays.length >= 2);
  for (const d of delays) assert.equal(d, "Math.min(i * 25, 150)");
  for (const [, duration] of find.matchAll(/grow\(map, [^)]*?, (\w+)\);/g)) assert.equal(duration, "0");
});

test("About is text-first: no 3D, particle or cursor effects load", () => {
  const about = read("about.html");
  for (const id of ["liquid", "dust", "build"]) assert.match(about, new RegExp(`id="${id}" hidden`), id);
  assert.doesNotMatch(read("assets/js/about.js"), /^import .*gl\.js/m);
});

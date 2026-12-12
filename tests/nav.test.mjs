import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const site = new URL("../site/", import.meta.url);
const read = path => readFileSync(new URL(path, site), "utf8");
const shell = read("assets/js/shell.js");
const about = read("about.html");

test("the header has exactly four destinations", () => {
  const pages = shell.match(/const PAGES = (\[.*\]);/)[1];
  const labels = [...pages.matchAll(/"([^"]+)"\]/g)].map(m => m[1]);
  assert.deepEqual(labels, ["Help", "Find", "How to use", "About"]);
});

test("every page stays reachable from the header, the How to use switch or About", () => {
  const linked = new Set([...(shell + about).matchAll(/["'](\w[\w-]*\.html)/g)].map(m => m[1]));
  // help.html only redirects old links to index.html.
  const pages = readdirSync(site).filter(f => f.endsWith(".html") && f !== "help.html");
  assert.deepEqual(pages.filter(p => !linked.has(p)), []);
});

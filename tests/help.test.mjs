import test from "node:test";
import assert from "node:assert/strict";
import { DEVICES, FIRST_AID, canShowCard, isApproved } from "../site/assets/js/help-cards.js";
import { matchCardNames } from "../site/assets/js/match.js";

test("device requests suggest card names and leave exact model selection to the caller", () => {
  assert.deepEqual(matchCardNames("Where does this EpiPen go?"), ["epinephrine"]);
  assert.deepEqual(matchCardNames("EpiPen Jr clear cap"), ["epinephrine"]);
  assert.deepEqual(matchCardNames("EpiPen or AED"), ["epinephrine", "aed"]);
  assert.deepEqual(matchCardNames("Auvi-Q auto-injector"), []);
  assert.deepEqual(matchCardNames("My throat feels tight and I am covered in hives."), []);
});

test("all shipped cards require review before emergency display", () => {
  for (const card of [...Object.values(DEVICES), ...Object.values(FIRST_AID)]) {
    assert.equal(canShowCard(card, false), false, card.title);
    assert.equal(canShowCard(card, true), true, card.title);
    assert.ok(card.sources.length, card.title);
    assert.match(card.sources[0][1], /^https:/);
  }
  assert.equal(Object.hasOwn(FIRST_AID, "epinephrine"), false);
  assert.deepEqual(Object.keys(DEVICES), ["epipen-twist", "epipen-jr-twist"]);
  for (const card of Object.values(DEVICES)) {
    assert.match(card.model, /TWIST TO REMOVE CAP/);
    assert.ok(card.version && card.illustration);
  }
});

test("sign-off is personal, dated and scoped to one exact card version", () => {
  const card = DEVICES["epipen-twist"];
  const review = {
    status: "approved",
    version: card.version,
    reviewer: "Test reviewer",
    qualification: "Test credential",
    date: "2026-12-07",
  };
  assert.equal(isApproved({ ...card, review }), true);
  assert.equal(isApproved({ ...card, review: { ...review, version: "old-version" } }), false);
  assert.equal(isApproved({ ...card, review: { ...review, qualification: "" } }), false);
  assert.equal(isApproved({ ...card, review: { ...review, date: "" } }), false);
});

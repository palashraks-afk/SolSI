import test from "node:test";
import assert from "node:assert/strict";
import { journeyPlan, handoverNote, EQUIPMENT, NAMES } from "../site/assets/js/journey.js";
import { FIRST_AID, DEVICES, isApproved } from "../site/assets/js/help-cards.js";
import { ART, ART_FOR } from "../site/assets/js/tutorial-art.js";
import { ITEMS, PLACES } from "../site/assets/js/icons.js";

const CALL = "Call 911 now. Put the phone on speaker and follow the dispatcher.";
const STAY = "Stay with the person. Do not leave them alone.";
// Every line "Do this now" may show while cards are unreviewed. Anything else would be new clinical wording.
const ALLOWED = new Set([CALL, STAY,
  "Call 911 if it could be serious, or if you are not sure.",
  "Call 911 now and tell them what you feel. Stay on the line.",
  "If they are not awake, not breathing normally, or you are worried, call 911 now.",
  "Watch their breathing and stay with them until help arrives or they recover."]);

test("adult not breathing: call first, stay, and an AED for a second helper", () => {
  const p = journeyPlan("my dad collapsed and is not breathing");
  assert.equal(p.level, "call");
  assert.deepEqual(p.doNow.slice(0, 2), [CALL, STAY]);
  assert.deepEqual(p.equipment.map(e => e.key), ["aed"]);
  assert.equal(p.mayBe[0].name, NAMES.aed);
  assert.match(p.mayBe[0].cue, /not breathing|collapsed/);
});

test("infant or child not breathing goes to the dispatcher with no equipment lookup", () => {
  for (const text of ["my baby is not breathing", "my 4 year old stopped breathing"]) {
    const p = journeyPlan(text);
    assert.equal(p.level, "call", text);
    assert.equal(p.status, "dispatcher", text);
    assert.equal(p.equipment.length, 0, text);
    assert.match(p.note, /dispatcher/, text);
  }
});

test("mixed descriptions ask which fits, and the answer narrows the plan", () => {
  const p = journeyPlan("She has heavy bleeding after a seizure.");
  assert.equal(p.status, "ambiguous");
  assert.equal(p.question.id, "pick");
  assert.deepEqual(p.question.options.map(o => o.value).sort(), ["bleed", "seizure"]);
  assert.equal(p.level, "call", "bleeding is a call-first situation");
  const picked = journeyPlan("She has heavy bleeding after a seizure.", { pick: "bleed" });
  assert.equal(picked.status, "possible");
  assert.deepEqual(picked.equipment.map(e => e.key), ["bleed"]);
});

test("unclear descriptions ask one question that changes the safe action", () => {
  const p = journeyPlan("he looks strange");
  assert.equal(p.level, "unclear");
  assert.equal(p.question.id, "breathing");
  const no = journeyPlan("he looks strange", { breathing: "no" });
  assert.equal(no.level, "call");
  assert.deepEqual(no.equipment.map(e => e.key), ["aed"]);
  const unsure = journeyPlan("he looks strange", { breathing: "unsure" });
  assert.equal(unsure.level, "call");
  assert.equal(unsure.equipment.length, 0);
  const yes = journeyPlan("he looks strange", { breathing: "yes" });
  assert.equal(yes.level, "unclear");
  assert.ok(yes.doNow.includes("Watch their breathing and stay with them until help arrives or they recover."));
});

test("describing your own symptoms never sends you to fetch anything and asks no bystander question", () => {
  const p = journeyPlan("my throat is closing and I have hives", { who: "self" });
  assert.equal(p.level, "call");
  assert.ok(!p.doNow.includes(STAY));
  assert.equal(p.doNow[0], "Call 911 now and tell them what you feel. Stay on the line.");
  assert.equal(journeyPlan("I feel strange", { who: "self" }).question, null);
});

test("while cards are unreviewed, Do this now only uses dispatcher-first wording", () => {
  const texts = ["he is choking", "bad burn on my arm", "she is having a seizure", "I think he overdosed on fentanyl",
    "grandma's face is drooping and her speech is slurred", "deep cut and lots of blood", "my brother swallowed bleach",
    "pulled from the pool", "I think it is heat stroke", "he looks strange"];
  for (const text of texts) for (const who of ["bystander", "self"]) {
    const p = journeyPlan(text, { who });
    for (const line of p.doNow) assert.ok(ALLOWED.has(line), `${text} / ${who}: ${line}`);
    for (const c of p.cards) assert.equal(c.approved, c.device ? false : isApproved(FIRST_AID[c.key]), text);
  }
});

test("epinephrine asks for the exact label, and every equipment key has a map type and a tutorial", () => {
  const p = journeyPlan("her throat is closing after a peanut");
  assert.equal(p.equipment[0].key, "epinephrine");
  assert.equal(p.equipment[0].exactLabel, true);
  for (const item of Object.values(EQUIPMENT)) {
    assert.ok(ITEMS[item.key] || PLACES[item.key], `${item.key} is a Find item`);
    assert.ok(ART[ART_FOR[item.key] ?? item.key], `${item.key} has tutorial art`);
  }
});

test("each tutorial has exactly one diagram per card step, so text and picture stay paired", () => {
  const pairs = [["aed", FIRST_AID.aed], ["naloxone", FIRST_AID.naloxone], ["bleed", FIRST_AID.bleed], ["drowning", FIRST_AID.drowning],
    ...Object.entries(DEVICES)];
  for (const [key, card] of pairs) {
    const art = ART[ART_FOR[key]];
    assert.equal(art.length, card.steps.length, `${key}: ${art.length} diagrams for ${card.steps.length} steps`);
    for (const svg of art) assert.match(svg, /role="img" aria-label="[^"]{12,}"/, `${key} diagram has a text alternative`);
  }
});

test("empty text gives no plan, and the dispatcher note is only the person's words and place", () => {
  assert.equal(journeyPlan("   ").level, "empty");
  assert.equal(handoverNote(" he fell ", " 5th and Main "), "What's happening: he fell\nWhere: 5th and Main");
  assert.equal(handoverNote("", ""), "");
});

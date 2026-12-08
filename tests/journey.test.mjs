import test from "node:test";
import assert from "node:assert/strict";
import { assess, emergencyFirst } from "../site/assets/js/assessment.js";
import { journeyPlan, handoverNote, EQUIPMENT, ACTION_TEXT, PRACTICE_SCENARIOS } from "../site/assets/js/journey.js";
import { FIRST_AID, DEVICES } from "../site/assets/js/help-cards.js";
import { ART, ART_FOR } from "../site/assets/js/tutorial-art.js";
import { ITEMS, PLACES } from "../site/assets/js/icons.js";

const call = ACTION_TEXT["call-local-emergency"];
const follow = ACTION_TEXT["follow-dispatcher"];
const stay = ACTION_TEXT["stay-with-person"];

async function plan(text, opts = {}) {
  const speaker = opts.who ?? "bystander";
  return journeyPlan(await assess(text, { speaker }), { who: speaker, ...opts });
}

test("Help keeps the call first and withholds an emergency equipment recommendation without signed guidance", async () => {
  const result = await plan(PRACTICE_SCENARIOS.aed);
  assert.equal(result.level, "call");
  assert.deepEqual(result.doNow, [call, follow, stay]);
  assert.equal(result.equipment, null);
  assert.equal(result.condition.label, "Possible cardiac arrest");
  assert.equal(result.question, null);
});

test("explicit practice examples can route to an age- or label-gated tutorial", async () => {
  for (const [key, text] of Object.entries(PRACTICE_SCENARIOS)) {
    assert.equal((await plan(text)).equipment, null);
    const result = await plan(text, { practiceItem: key });
    assert.equal(result.equipment.key, key);
    assert.equal(result.practiceExample, true);
    assert.equal(result.equipment.tutorialId, null);
  }
  assert.equal((await plan(PRACTICE_SCENARIOS.epinephrine, { practiceItem: "epinephrine" })).equipment.exactLabel, true);
});

test("pediatric and mixed urgent descriptions go directly to dispatcher fallback with no lookup or question", async () => {
  for (const text of [
    "my baby is not breathing", "my 4 year old stopped breathing", "she has heavy bleeding after a seizure",
  ]) {
    const result = await plan(text);
    assert.equal(result.level, "call", text);
    assert.deepEqual(result.doNow, [call, follow, stay]);
    assert.equal(result.equipment, null);
    assert.equal(result.question, null);
  }
});

test("the short nonurgent bystander question can escalate without inferring a device or a diagnosis", async () => {
  assert.match((await plan("he looks strange")).question.text, /awake and breathing normally/);
  for (const breathing of ["no", "unsure"]) {
    const result = await plan("he looks strange", { breathing });
    assert.equal(result.level, "call");
    assert.equal(result.equipment, null);
    assert.equal(result.condition, null);
    assert.equal(result.question, null);
  }
  assert.equal((await plan("he looks strange", { breathing: "yes" })).level, "unclear");
});

test("self description and no-tool conditions avoid bystander-only language or equipment", async () => {
  for (const text of ["my throat is closing and I have hives", "My face is drooping and one arm went weak"]) {
    const result = await plan(text, { who: "self" });
    assert.deepEqual(result.doNow, [call, follow]);
    assert.equal(result.equipment, null);
    assert.equal(result.question, null);
  }
});

test("emergency actions remain visible while the on-device model loads", () => {
  const result = journeyPlan(emergencyFirst(PRACTICE_SCENARIOS.naloxone, { speaker: "bystander" }), { waiting: true });
  assert.equal(result.status, "checking");
  assert.deepEqual(result.doNow, [call, follow, stay]);
  assert.equal(result.equipment, null);
});

test("each equipment name maps to the correct Find category and a tutorial", () => {
  for (const { key } of Object.values(EQUIPMENT)) {
    assert.ok(ITEMS[key] || PLACES[key], key);
    assert.ok(ART[ART_FOR[key] ?? key], key);
  }
});

test("each existing tutorial has one named diagram per card step", () => {
  const pairs = [["aed", FIRST_AID.aed], ["naloxone", FIRST_AID.naloxone], ["bleed", FIRST_AID.bleed], ["drowning", FIRST_AID.drowning],
    ...Object.entries(DEVICES)];
  for (const [key, card] of pairs) {
    const art = ART[ART_FOR[key]];
    assert.equal(art.length, card.steps.length, key);
    for (const svg of art) assert.match(svg, /role="img" aria-label="[^"]{12,}"/);
  }
});

test("empty descriptions stay empty and handoff notes preserve only the caller’s words and place", async () => {
  assert.equal((await plan("   ")).level, "empty");
  assert.equal(handoverNote(" he fell ", " 5th and Main "), "What's happening: he fell\nWhere: 5th and Main");
  assert.equal(handoverNote("", ""), "");
});

import assert from "node:assert/strict";
import test from "node:test";
import { assess, createAssessor, emergencyFirst, equipmentLinks } from "../site/assets/js/assessment.js";

const AED = "An adult is unresponsive and not breathing normally";
const NALOXONE = "An adult took opioids and will not wake up";
const bystander = { speaker: "bystander" };
const adult = { ...bystander, subjectAgeBand: "adult", deviceLabel: "Test-only device" };

function approval(version) {
  return { version, review: { status: "approved", version, reviewer: "Synthetic fixture", qualification: "Fixture", date: "2026-12-07" } };
}

function fixture(category, conditionId) {
  const tutorialKey = "test-only-" + category;
  const tutorial = {
    ...approval("fixture.1"),
    category,
    conditionId,
    ageBand: "adult",
    deviceLabel: adult.deviceLabel,
  };
  const guidance = {
    ...approval("fixture.2"),
    conditionId,
    category,
    ageBand: "adult",
    tutorialKey,
    tutorialVersion: tutorial.version,
  };
  return { guidance: { [category]: guidance }, tutorials: { [tutorialKey]: tutorial } };
}

test("the dispatcher and stay-with-person actions are synchronous, including in mixed and pediatric cases", () => {
  for (const phrase of [
    AED, NALOXONE, "Adult took opioids with pinpoint pupils", "A six month old baby cannot breathe",
    "Unresponsive after falling into the pool, only gasping", "Heavy bleeding and chest pain",
    "My chest is not rising", "My face is drooping and my speech is slurred",
  ]) {
    const result = emergencyFirst(phrase, bystander);
    assert.equal(result.urgency, "emergency", phrase);
    assert.equal(result.escalation, "call-local-emergency-now", phrase);
    assert.deepEqual(result.immediateActionIds, ["call-local-emergency", "follow-dispatcher", "stay-with-person"]);
    assert.equal(result.equipment, null);
  }
  assert.deepEqual(emergencyFirst("I have chest pressure", { speaker: "self" }).immediateActionIds,
    ["call-local-emergency", "follow-dispatcher"]);
});

test("local model and explicit cues agree on supported possible conditions without releasing draft gear or tutorials", async () => {
  for (const [phrase, context, condition] of [
    [AED, adult, "cardiac-arrest"],
    ["My dad collapsed and isn’t breathing", bystander, "cardiac-arrest"],
    [NALOXONE, adult, "opioid-overdose"],
    ["My face is drooping and one arm went weak", { speaker: "self" }, "stroke"],
  ]) {
    const result = await assess(phrase, context);
    assert.equal(result.condition?.id, condition, phrase);
    assert.equal(result.assessmentStatus, "possible");
    assert.equal(result.immediateActionIds[0], "call-local-emergency");
    assert.equal(result.equipment, null);
    assert.equal(result.tutorialId, null);
    assert.ok(!JSON.stringify(result).includes(phrase));
  }
});

test("mixed, negated, historical, pediatric, vague and self AED descriptions never produce a gear result", async () => {
  for (const [phrase, context] of [
    ["Unresponsive and not breathing after choking", adult],
    ["Unresponsive and not breathing after taking heroin", adult],
    ["A 4 year old is unresponsive and not breathing", adult],
    ["My 8-month-old closed his eyes, is unresponsive and has no breaths", adult],
    ["Unresponsive and not breathing, then breathing normally", adult],
    ["Unresponsive and not breathing yesterday", adult],
    ["No slurred speech, just a scratch", adult],
    ["I've taken no opioids but feel unwell", { speaker: "self" }],
    ["They might be ill", bystander],
    ["I am unresponsive and not breathing", { speaker: "self" }],
  ]) {
    const result = await createAssessor(fixture("aed", "cardiac-arrest"))(phrase, context);
    assert.equal(result.assessmentStatus, "uncertain", phrase);
    assert.equal(result.condition, null);
    assert.equal(result.equipment, null);
    assert.equal(result.tutorialId, null);
  }
  assert.equal((await assess("")).assessmentStatus, "empty");
  assert.equal((await assess("I feel off")).urgency, "undetermined");
});

test("a failed or disagreeing model preserves the immediate action and never emits equipment", async () => {
  const unavailable = createAssessor({ loadModel: async () => { throw new Error("offline"); } });
  const disagreement = createAssessor({ loadModel: async () => ({ understand: () => ({ top: "naloxone", sure: true }) }) });
  for (const [run, status] of [[unavailable, "unavailable"], [disagreement, "uncertain"]]) {
    const result = await run(AED, adult);
    assert.equal(result.assessmentStatus, status);
    assert.equal(result.escalation, "call-local-emergency-now");
    assert.equal(result.condition, null);
    assert.equal(result.equipment, null);
  }
});

test("synthetic review fixtures preserve category and exact card version across the handoff", async () => {
  for (const [phrase, category, condition] of [
    [AED, "aed", "cardiac-arrest"],
    [NALOXONE, "naloxone", "opioid-overdose"],
  ]) {
    const assessor = createAssessor(fixture(category, condition));
    const result = await assessor(phrase, adult);
    assert.deepEqual(result.equipment, { category, lookup: "second-helper", guidanceId: condition + "@fixture.2" });
    assert.equal(result.tutorialId, "test-only-" + category + "@fixture.1");
    assert.deepEqual(equipmentLinks(result.equipment.category), {
      find: "find.html?item=" + category + "&near=1",
      practice: "first-aid.html#" + category,
    });
    assert.equal((await assessor(phrase, { ...adult, deviceLabel: "Another device" })).tutorialId, null);
    assert.equal((await assessor(phrase, bystander)).equipment, null);
  }
  assert.equal(equipmentLinks("constructor"), null);
});

test("stale sign-off, missing versions, and mismatched guidance/card scope fail closed", async () => {
  const options = fixture("aed", "cardiac-arrest");
  const guidance = options.guidance.aed;
  const tutorial = options.tutorials[guidance.tutorialKey];
  tutorial.review.version = "retired";
  assert.equal((await createAssessor(options)(AED, adult)).tutorialId, null);
  tutorial.review.version = tutorial.version;
  tutorial.conditionId = "another-condition";
  assert.equal((await createAssessor(options)(AED, adult)).tutorialId, null);
  tutorial.conditionId = guidance.conditionId;
  guidance.tutorialVersion = "";
  assert.equal((await createAssessor(options)(AED, adult)).tutorialId, null);
  guidance.review.version = "retired";
  assert.equal((await createAssessor(options)(AED, adult)).equipment, null);
  guidance.review.version = guidance.version;
  guidance.category = "naloxone";
  assert.equal((await createAssessor(options)(AED, adult)).equipment, null);
});

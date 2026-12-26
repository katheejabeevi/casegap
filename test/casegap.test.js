import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { CASES } from "../src/cases.js";
import { compare, pointsFor } from "../src/compare.js";
import { FACTS, readStory } from "../src/facts.js";
import { findGaps } from "../src/gaps.js";
import { closeGap, openItems, saveGaps, status, withIrys } from "../src/irys.js";
import { readPaper, unreadable } from "../src/paper.js";
import { POINTS } from "../src/points.js";
import { summarise } from "../src/summary.js";
import { STEPS } from "../src/steps.js";
import { WIDER } from "../src/wider.js";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const example = (name) => JSON.parse(read(`examples/${name}.json`));

const found = (story) => readStory(story).map((f) => f.id);

test("every case a step points to exists, and every case is used", () => {
  const steps = Object.values(STEPS).flat().flatMap((step) => step.cases);
  for (const id of steps) assert.ok(CASES[id], id);
  for (const [id, c] of Object.entries(CASES)) assert.ok(steps.includes(id) || c.factors, id);
});

test("every comparison case uses known facts and points, and has a clear result", () => {
  for (const [id, c] of Object.entries(CASES).filter(([, c]) => c.factors)) {
    assert.ok(["survived", "hurt"].includes(c.effect), id);
    assert.ok(["child", "woman"].includes(c.person), id);
    for (const fact of c.facts) assert.ok(FACTS.some((f) => f.id === fact), `${id}: ${fact}`);
    for (const factor of c.factors) {
      assert.ok(POINTS.some((p) => p.id === factor.on), `${id}: ${factor.on}`);
      assert.ok(factor.text && factor.quote, id);
      assert.ok((c.effect === "hurt" ? ["hurt"] : ["helped", "overcome"]).includes(factor.side), `${id}: ${factor.side}`);
    }
  }
});

test("the story is read, and a plain 'not' is respected", () => {
  const { story, facts } = example("child-late");
  assert.deepEqual(found(story).sort(), [...facts].sort());
  assert.deepEqual(found("He is not a relative, and not a stranger. There was no threat."), []);
  assert.deepEqual(found("Three men took her away in a car. She did not know them."), ["stranger", "group", "taken"]);
  assert.deepEqual(found("Usne shaadi ka vaada kiya aur dhamki di."), ["threat", "promise"]);
  assert.deepEqual(found("She reported it after two months because she was afraid"), ["delay"]);
  assert.deepEqual(found("He promised to marry her and she became pregnant"), ["promise", "pregnancy"]);
  assert.deepEqual(found("We went to the police the same day."), []);
  assert.deepEqual(found(""), []);
});

const answersOf = (group) => Object.fromEntries(Object.entries(group).map(([id, { answer }]) => [id, answer]));

test("an FIR fills in what it says, with the line, and nothing else", () => {
  const text = read("examples/invented-fir.txt");
  const { person, answers, evidence, facts } = readPaper(text);
  assert.equal(person, "child");
  assert.deepEqual(answersOf(answers), { fir: "yes", prompt: "no", officer: "no", copy: "yes" });
  assert.deepEqual(answersOf(evidence), { delay: "no", identity: "yes", told: "yes", support: "yes", dispute: "yes" });
  assert.deepEqual(facts.map((f) => f.id), ["known", "threat", "delay"]);
  assert.ok(text.includes(evidence.told.line));
});

test("a refusal, a plan and an unknown accused are read correctly", () => {
  const refused = readPaper("I am 24 years old. The officer refused to register the FIR. The medical examination will be done tomorrow. No copy was given to me.");
  assert.equal(refused.person, "woman");
  assert.deepEqual(answersOf(refused.answers), { fir: "no", copy: "no" });
  assert.equal(refused.evidence.medical, undefined);
  const stranger = readPaper("7. Details of known / suspected / unknown accused with full particulars: Unknown person\n8. Reasons for delay in reporting by the complainant / informant: The family was threatened");
  assert.deepEqual(answersOf(stranger.evidence), { identity: "no", delay: "yes" });
  const sameDay = readPaper("Date of incident: 3 March 2026.\nFIR registered on 4 March 2026.\nThe girl, aged 12 years, was medically examined on 7 March 2026.");
  assert.deepEqual(answersOf(sameDay.answers), { fir: "yes", prompt: "yes", medical: "late" });
});

test("the summary is plain, uses only the paper, and leaves out names", () => {
  const { story, points } = summarise(readPaper(read("examples/invented-fir.txt")));
  assert.equal(story, "This paper reports a sexual offence against a child, aged 13. It says this happened on 1 September 2026. It was reported 5 days later, on 6 September 2026, and it gives no reason for the delay.");
  assert.ok(points.includes("A teacher was told about it."));
  assert.doesNotMatch(points.join(" "), /Mr Z|Child A|Example Nagar/);
  const accusedOnly = readPaper("The accused, aged 40, was arrested. POCSO case.");
  assert.equal(accusedOnly.years, null);
});

test("scans and other languages are noticed", () => {
  assert.equal(unreadable("  \n 12/3"), "scan");
  assert.equal(unreadable("यह एक परीक्षण है। ".repeat(30)), "language");
  assert.equal(unreadable(read("examples/invented-fir.txt")), null);
});

test("a late report with no reason shows cases that failed, and one that still succeeded", () => {
  const { gaps, failed, succeeded } = compare(example("child-late"));
  const delay = gaps.find((g) => g.id === "delay");
  assert.deepEqual(delay.cases.map((c) => c.factor.side), ["hurt", "hurt", "overcome"]);
  assert.ok(failed.length && succeeded.length);
  for (const c of [...failed, ...succeeded]) assert.ok(c.shared.length, c.name);
});

test("a good answer is a strength, and an old dispute is a gap", () => {
  const { gaps, strengths } = compare(example("child-late"));
  assert.ok(strengths.some((s) => s.id === "age" && s.cases.every((c) => c.factor.side === "helped")));
  assert.ok(gaps.some((g) => g.id === "dispute"));
  assert.ok(compare({ person: "woman", evidence: { dispute: "no" } }).strengths.some((s) => s.id === "dispute"));
});

test("every point can say how the new case stands", () => {
  for (const p of POINTS) for (const answer of ["yes", "no", "unsure"]) assert.ok(p.yours[answer], `${p.id}.${answer}`);
});

test("the story can fill in answers too, for the person the user chose", () => {
  const told = readPaper("She told her mother. The samples were not sent to the lab.", { person: "child" });
  assert.equal(told.person, "child");
  assert.deepEqual(answersOf(told.evidence), { told: "yes", lab: "no" });
});

test("a case is only called lost before when a failed one is really close", () => {
  assert.equal(compare({ person: "child", facts: ["known", "delay"] }).lostBefore, true);
  assert.equal(compare({ person: "child", facts: ["known"] }).lostBefore, false);
  assert.equal(compare({ person: "child", facts: ["group", "changed"] }).lostBefore, false); // only a woman's case shares both
  assert.equal(compare({ person: "woman" }).lostBefore, false);
});

test("questions fit the case", () => {
  const ids = (person, facts) => pointsFor(person, facts).map((p) => p.id);
  assert.ok(ids("child", []).includes("age") && !ids("woman", []).includes("age"));
  assert.ok(ids("woman", ["promise"]).includes("promise") && !ids("woman", []).includes("promise"));
  assert.ok(!ids("child", ["died"]).includes("account"));
});

test("with no facts there are no similar cases, and wrong input is refused", () => {
  const none = compare({ person: "child" });
  assert.equal(none.failed.length + none.succeeded.length + none.wider.length + none.gaps.length, 0);
  assert.throws(() => compare({ person: "man" }), /person/);
  assert.throws(() => compare({ person: "child", facts: ["name"] }), /Unknown fact/);
  assert.throws(() => compare({ person: "child", evidence: { lab: "maybe" } }), /must be one of/);
});

test("the wider list gives no reasons and does not repeat the cases that were read", () => {
  const read = new Set(Object.values(CASES).map((c) => c.insc));
  for (const c of WIDER) {
    assert.ok(!read.has(c.insc), c.name);
    assert.deepEqual(Object.keys(c), ["name", "date", "insc", "scr", "result", "facts"]);
  }
});

test("every case has its details and a secure link", () => {
  for (const [key, c] of Object.entries(CASES)) {
    for (const field of ["name", "date", "insc", "scr", "path", "problem", "decided", "quote"]) assert.ok(c[field], `${key}.${field}`);
    assert.match(c.link, /^https:\/\//);
    assert.match(c.insc, /^\d{4} INSC \d+$/);
    assert.ok(["enforced", "survived", "hurt"].includes(c.effect), key);
  }
});

test("a late child case lists missing steps first, then late, then unknown", () => {
  const { gaps, done, unanswered } = findGaps(example("child-late"));
  assert.deepEqual(gaps.map((g) => [g.id, g.status]), [
    ["cwc", "missing"], ["magistrate", "missing"], ["aid", "missing"],
    ["prompt", "late"], ["medical", "late"], ["accused", "find out"],
  ]);
  assert.equal(done, 6);
  assert.deepEqual(unanswered.map((s) => s.id), ["investigation"]);
});

test("a late report shows cases that went both ways", () => {
  const effects = findGaps(example("child-late")).gaps.find((g) => g.id === "prompt").cases.map((c) => c.effect);
  assert.ok(effects.includes("survived") && effects.includes("hurt"));
});

test("a refused FIR leads to Lalita Kumari", () => {
  const { gaps } = findGaps(example("woman-refused"));
  assert.equal(gaps[0].id, "fir");
  assert.equal(gaps[0].cases[0].insc, "2013 INSC 748");
});

test("a complete case has no gaps, and an empty one makes no claims", () => {
  assert.equal(findGaps(example("woman-complete")).gaps.length, 0);
  const empty = findGaps({ person: "child", answers: {} });
  assert.equal(empty.gaps.length, 0);
  assert.equal(empty.done, 0);
  assert.equal(empty.unanswered.length, STEPS.child.length);
});

test("wrong input is refused", () => {
  assert.throws(() => findGaps({ person: "toString", answers: {} }), /person/);
  assert.throws(() => findGaps({ person: "child", answers: { hospital: "no" } }), /Unknown step/);
  assert.throws(() => findGaps({ person: "child", answers: { fir: "maybe" } }), /must be one of/);
});

test("the built page is up to date with the source", () => {
  const page = read("index.html");
  for (const c of Object.values(CASES)) assert.ok(page.includes(c.link), c.name);
  for (const file of ["steps", "facts", "points", "wider"]) assert.ok(page.includes(read(`src/${file}.js`).replace(/^export /gm, "")), `${file}: run npm run build:web`);
});

test("the real Irys server stays unfinished until every gap is closed", async () => {
  const project = mkdtempSync(join(tmpdir(), "casegap-test-"));
  try {
    for (const name of ["child-late", "woman-refused", "woman-complete"]) {
      await withIrys(project, async (call) => {
        const { blackboard_id, gaps } = await saveGaps(call, example(name));
        assert.equal(gaps.length, openItems(example(name)).length);
        assert.equal((await status(call, blackboard_id)).critical_signals.length, gaps.length);
        assert.equal((await status(call, blackboard_id)).converged, gaps.length === 0);
        for (const gap of gaps) {
          assert.equal((await status(call, blackboard_id)).converged, false);
          await assert.rejects(closeGap(call, blackboard_id, gap.id, " "), /Say what shows/);
          await closeGap(call, blackboard_id, gap.id, `Invented proof for ${gap.id}`);
          await assert.rejects(closeGap(call, blackboard_id, gap.id, "again"), /No open gap/);
        }
        assert.equal((await status(call, blackboard_id)).converged, true);
      });
    }
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

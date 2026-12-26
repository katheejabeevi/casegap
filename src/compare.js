import { CASES } from "./cases.js";
import { FACTS } from "./facts.js";
import { POINTS } from "./points.js";
import { WIDER } from "./wider.js";

const REPLIES = ["yes", "no", "unsure", "skip"];
const OUTCOME = { survived: "succeeded", hurt: "failed" };

export const pointsFor = (person, facts) =>
  POINTS.filter((p) => (!p.person || p.person === person) && (!p.when || facts.includes(p.when)) && !facts.includes(p.unless));

// The more facts two cases share, the higher the past case is listed.
function rank(cases, person, facts) {
  return cases
    .map((c) => ({ ...c, shared: c.facts.filter((f) => facts.includes(f)) }))
    .sort((a, b) => b.shared.length - a.shared.length || (b.person === person) - (a.person === person) || b.date.localeCompare(a.date));
}

// evidence: { pointId: "yes" | "no" | "unsure" | "skip" }
// Only cases that were read by hand give reasons. The wider list gives none.
export function compare({ person, facts = [], evidence = {} }) {
  if (!["child", "woman"].includes(person)) throw new Error('"person" must be one of: child, woman');
  for (const fact of facts) if (!FACTS.some((f) => f.id === fact)) throw new Error(`Unknown fact "${fact}"`);
  for (const [id, answer] of Object.entries(evidence)) {
    if (!POINTS.some((p) => p.id === id)) throw new Error(`Unknown evidence "${id}"`);
    if (!REPLIES.includes(answer)) throw new Error(`"${id}" must be one of: ${REPLIES.join(", ")}`);
  }
  const read = rank(
    Object.entries(CASES).filter(([, c]) => c.factors).map(([id, c]) => ({ id, ...c, result: OUTCOME[c.effect] })),
    person, facts,
  );
  const lessons = (point, sides) => sides.flatMap(([side, most]) =>
    read.flatMap((c) => c.factors.filter((f) => f.on === point.id && f.side === side).map((factor) => ({ ...c, factor }))).slice(0, most));

  const strengths = [];
  const gaps = [];
  for (const point of pointsFor(person, facts)) {
    const answer = evidence[point.id] ?? "skip";
    if (answer === "skip") continue;
    if (answer === (point.good ?? "yes")) strengths.push({ ...point, cases: lessons(point, [["helped", 2], ["overcome", point.id === "delay" ? 2 : 0]]) });
    else gaps.push({ ...point, status: answer === "unsure" ? "find out" : "gap", cases: lessons(point, [["hurt", 2], ["overcome", 1]]) });
  }
  gaps.sort((a, b) => (a.status === "find out") - (b.status === "find out"));

  const similar = read.filter((c) => c.shared.length);
  const wider = facts.length ? rank(WIDER, person, facts).filter((c) => c.shared.length) : [];
  return {
    strengths, gaps,
    // "A case like this was lost before" is only said when a failed case is about the same kind of person and shares two facts.
    lostBefore: similar.some((c) => c.result === "failed" && c.person === person && c.shared.length >= 2),
    failed: similar.filter((c) => c.result === "failed").slice(0, 3),
    succeeded: similar.filter((c) => c.result === "succeeded").slice(0, 3),
    wider: wider.slice(0, 12), widerCount: wider.length,
  };
}

import { CASES } from "./cases.js";
import { STEPS } from "./steps.js";

const STATUS = { no: "missing", late: "late", unsure: "find out" };
const ANSWERS = ["yes", "late", "no", "unsure", "skip"];
const ORDER = ["missing", "late", "find out"];

// answers: { stepId: "yes" | "late" | "no" | "unsure" | "skip" }
export function findGaps({ person, answers }) {
  const steps = Object.hasOwn(STEPS, person) ? STEPS[person] : null;
  if (!steps) throw new Error(`"person" must be one of: ${Object.keys(STEPS).join(", ")}`);
  for (const [id, answer] of Object.entries(answers ?? {})) {
    if (!steps.some((step) => step.id === id)) throw new Error(`Unknown step "${id}"`);
    if (!ANSWERS.includes(answer)) throw new Error(`"${id}" must be one of: ${ANSWERS.join(", ")}`);
  }
  const gaps = [];
  const unanswered = [];
  let done = 0;
  for (const step of steps) {
    const answer = answers?.[step.id] ?? "skip";
    if (answer === "yes") done += 1;
    else if (answer === "skip") unanswered.push(step);
    else gaps.push({ ...step, status: step.noMeansLate && answer === "no" ? "late" : STATUS[answer], cases: step.cases.map((id) => ({ id, ...CASES[id] })) });
  }
  gaps.sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  return { total: steps.length, done, gaps, unanswered };
}

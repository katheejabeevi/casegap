// A short, plain summary of a case paper. It uses only what readPaper found,
// leaves out names, and never repeats details of the incident.
const longDate = (date) => date.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const TOLD = /\b(?:told|informed|confided in)\b[^.]{0,30}?\b(mother|father|parent|guardian|aunt|uncle|grandmother|grandfather|sister|brother|husband|teacher|friend|doctor|neighbour|social worker)/i;
const FACT_TEXT = {
  known: "The accused is someone they knew.",
  stranger: "The accused was a stranger.",
  group: "There is more than one accused.",
  taken: "The person was taken away or kept somewhere.",
  threat: "There were threats.",
  promise: "It mentions a promise of marriage.",
  relationship: "It mentions a relationship or consent.",
  noinjury: "The doctor noted no injuries.",
  changed: "Someone changed their account.",
  pregnancy: "It mentions a pregnancy.",
  disability: "The person has a disability.",
  died: "The person has died.",
};
const EVIDENCE_TEXT = {
  support: { yes: "A witness or a record may support the account.", no: "It says nobody else saw or supports it." },
  identity: { yes: "It names the accused.", no: "The accused is not known yet." },
  dispute: { yes: "The two sides had an old dispute." },
  age: { yes: "There is a paper that shows the child's age." },
  lab: { no: "Samples were not sent to the lab." },
};
const STEP_TEXT = {
  fir: { no: "The police have not registered an FIR." },
  officer: { no: "A male officer took the statement." },
  medical: { yes: "The medical check was done within a day.", late: "The medical check was done late." },
  magistrate: { yes: "A magistrate recorded the statement.", no: "No magistrate has recorded the statement." },
  investigation: { no: "The investigation is still open after two months." },
};

export function summarise({ person, years, dates, answers, evidence, facts, source = "This paper reports" }) {
  const who = person === "child" ? "a child" : person === "woman" ? "a woman" : "a person";
  const age = years !== null && (person === "child") === (years < 18) ? `, aged ${years}` : "";
  const story = [`${source} a sexual offence against ${who}${age}.`];
  if (dates.happened) story.push(`It says this happened on ${longDate(dates.happened)}.`);
  if (dates.reported) {
    const gap = { 0: "the same day", 1: "the next day" }[dates.days] ?? (dates.days ? `${dates.days} days later` : "");
    const reason = evidence.delay ? (evidence.delay.answer === "yes" ? ", and it gives a reason for the delay" : ", and it gives no reason for the delay") : "";
    story.push(`It was reported ${gap ? `${gap}, ` : ""}on ${longDate(dates.reported)}${reason}.`);
  }
  const told = evidence.told?.answer === "yes" && evidence.told.line.match(TOLD);
  const pick = (texts, found) => Object.entries(texts).flatMap(([id, t]) => t[found[id]?.answer] ?? []);
  const points = [
    ...facts.flatMap((f) => FACT_TEXT[f.id] ?? (f.id === "delay" && !dates.days ? "It was reported late." : [])),
    ...(told ? [`${/^[aeiou]/i.test(told[1]) ? "An" : "A"} ${told[1].toLowerCase()} was told about it.`] : []),
    ...pick(EVIDENCE_TEXT, evidence),
    ...pick(STEP_TEXT, answers),
  ];
  return { story: story.join(" "), points };
}

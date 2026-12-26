// Reads the text of a case paper (FIR, medical report, notes) with word rules.
// It only reports what the paper says. "Not found" is never treated as "missing".
import { readStory } from "./facts.js";

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const DATE = /\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b|\b(\d{1,2})(?:st|nd|rd|th)? (?:day of )?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,? (\d{4})\b|\b(\d{4})-(\d{2})-(\d{2})\b/gi;
const DAY = 86400000;

export function datesIn(text) {
  return [...text.matchAll(DATE)].flatMap((m) => {
    const [d, mo, y] = m[1] ? [m[1], m[2], m[3]] : m[4] ? [m[4], MONTHS.indexOf(m[5].toLowerCase()) + 1, m[6]] : [m[9], m[8], m[7]];
    const date = new Date(Date.UTC(+y, mo - 1, +d));
    return date.getUTCMonth() === mo - 1 && date.getUTCDate() === +d ? [date] : [];
  });
}

// Joins lines that the page width broke, so one sentence stays in one piece.
export function toLines(text) {
  const raw = text.replace(/[’‘]/g, "'").split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim());
  const longest = Math.max(0, ...raw.map((l) => l.length));
  const lines = [];
  let joinNext = false;
  for (const line of raw) {
    const starts = /^(?:\(?\d{1,2}[.)]|\([a-z]\)|[-•*]|\d{1,2} \w+ \d{4}\b)/i.test(line);
    if (line && joinNext && !starts) lines[lines.length - 1] += ` ${line}`;
    else if (line) lines.push(line);
    joinNext = Boolean(line) && line.length > Math.min(longest * 0.75, 70) && !/[.;?!]$/.test(line);
  }
  return lines;
}
const sentences = (line) => line.replace(/\b(Dr|Mr|Mrs|Ms|Smt|No|Sec|Insp|P\.S|F\.I\.R|S\.I)\. /g, "$1.\u00a0").split(/(?<=[.;?!]) (?=[A-Z("'])/).map((s) => s.replaceAll("\u00a0", " "));

const NOT = /\b(?:not|no|nor|never|without|nobody|refused?|refusal|denied|didn't|wasn't|hasn't)\b/i;
const LATER = /\b(?:will|shall|would|to be (?!correct)|yet to|pending|awaited|proposed|requested?|request|may be|should|must)\b/i;
const PERSON = "(?:child|girl|boy|victim|survivor|woman|complainant|prosecutrix|she|her)";
const ADULT = "(?:mother|father|parents?|guardian|aunt|uncle|grandmother|grandfather|sister|brother|husband|support person|social worker)";

// [answer id, words, "no" allowed]. One sentence must match.
const STEP_RULES = [
  ["fir", /\bf\.?i\.?r\.?\b[^.]{0,60}\b(?:registered|lodged|recorded)\b|\b(?:regist(?:er|ered|ration)|lodg(?:e|ed))\b[^.]{0,30}\b(?:f\.?i\.?r\b|complaint)/i, true],
  ["copy", /\bcopy\b[^.]{0,60}\b(?:given|supplied|provided|received|handed)\b|\b(?:given|gave|supplied|provided|received|signs? for|receipt for)\b[^.]{0,20}\bcopy\b|receipt for (?:a|the) free copy/i, true],
  ["cwc", /\b(?:informed|told|intimat\w+|reported|sent|produced|notified)\b[^.]{0,60}\b(?:child welfare committee|cwc)\b|\b(?:child welfare committee|cwc)\b[^.]{0,60}\b(?:informed|told|intimated|notified)\b/i, true, "child"],
  ["adult", new RegExp(`\\bstatement\\b[^.]{0,120}\\b(?:in the presence of|with|alongside)\\b[^.]{0,20}\\b${ADULT}\\b|\\bin the presence of [^.]{0,20}\\b${ADULT}\\b[^.]{0,80}\\bstatement\\b`, "i"), true],
  ["place", /\bstatement\b[^.]{0,80}\b(?:at (?:her|the) (?:home|house|residence)|place of her choice|place she chose)\b/i, true, "woman"],
  ["hospital", /\bfree (?:of cost )?(?:medical )?(?:treatment|first aid)\b|\btreat(?:ed|ment)\b[^.]{0,30}\bfree of cost\b/i, true, "woman"],
  ["accused", /\baccused\b[^.]{0,60}\b(?:medically examined|medical examination|samples? (?:were |was )?(?:taken|collected))\b|\bmedical examination of the accused\b/i, true],
  ["magistrate", /\bstatement\b[^.]{0,80}\b(?:magistrate|s(?:ection|ec\.?|\.)? ?(?:183|164)\b)|\bmagistrate\b[^.]{0,60}\bstatement\b/i, true],
  ["aid", /\b(?:informed|told|advised|explained|offered)\b[^.]{0,60}\b(?:free (?:legal aid|lawyer|legal help)|legal services authority|legal aid)\b|\blegal aid (?:lawyer|counsel|advocate)\b[^.]{0,30}\b(?:appointed|assigned|given)\b/i, true],
];
const PROOF_RULES = [
  ["told", new RegExp(`\\b(?:told|informed|disclosed (?:it |this )?to|narrated (?:it |this |the \\w+ )?to|confided in)\\b (?:(?:her|his|the|my|a|class|elder|younger) ){0,3}(?:${ADULT}|teacher|friend|doctor|family|neighbour)\\b`, "i"), false],
  ["medical", /\b(?:medical report|medico-?legal|mlc|examined at [^.]{0,40}hospital|medically examined)\b/i, true],
  ["age", /\b(?:birth certificate|date of birth certificate|matriculation certificate|school (?:\w+ ){0,2}certificate|admission register)\b/i, true, "child"],
  ["support", /\b(?:eye-?witness|cctv|video|screenshots?|whatsapp|call (?:records|details))\b|\bsaw\b[^.]{0,60}\b(?:accused|him|them|child|girl|her)\b|\bsupports? (?:what|the (?:account|statement|version))\b/i, true],
  ["dispute", /\b(?:quarrel(?:l?ed)?|enmity|land dispute|property dispute|old dispute|money dispute|litigation between)\b/i, true],
  ["lab", /\b(?:sent|forwarded|dispatched|deposited|received)\b[^.]{0,50}\b(?:fsl|forensic|laborator(?:y|ies))\b|\bsamples?\b[^.]{0,50}\b(?:sent|forwarded|dispatched)\b/i, true],
];

function match(sentence, words, noAllowed) {
  const hit = sentence.match(words);
  if (!hit || LATER.test(sentence.slice(Math.max(0, hit.index - 40)))) return null;
  const near = sentence.slice(Math.max(0, hit.index - 30), hit.index + hit[0].length + 12);
  if (!NOT.test(near)) return "yes";
  return noAllowed ? "no" : null;
}

// The text after a printed form label, up to the next numbered item.
function afterLabel(lines, label) {
  const at = lines.findIndex((l) => label.test(l));
  if (at < 0) return null;
  const same = lines[at].slice(lines[at].match(label).index + lines[at].match(label)[0].length).replace(/^[\s:()–-]+/, "");
  const next = lines[at + 1] && !/^\(?\d{1,2}[.)]/.test(lines[at + 1]) ? lines[at + 1] : "";
  return { value: same || next, line: same ? lines[at] : `${lines[at]} ${next}`.trim() };
}
function dateNear(lines, words) {
  for (const [i, line] of lines.entries()) {
    if (!words.test(line)) continue;
    const date = datesIn(line)[0] ?? datesIn(lines[i + 1] ?? "")[0];
    if (date) return { date, line };
  }
  return null;
}
// Printed words on the standard FIR form are not part of what happened.
const FORM_WORDS = /details of known ?\/ ?suspected ?\/ ?unknown accused[^:]*:?|reasons? for delay in reporting[^:]*:?|type of information[^:]*:?/gi;

// known.person: the child/woman choice, when the user already made it.
export function readPaper(text, known = {}) {
  const lines = toLines(text);
  const answers = {};
  const evidence = {};
  const put = (group, id, answer, line) => { group[id] ??= { answer, line }; };
  const whole = lines.join("\n");

  // The accused's age is skipped, so it is not taken for the victim's.
  const age = [...whole.matchAll(/\bage(?:d)?\s*:?\s*(?:about )?(\d{1,2})\b|\b(\d{1,2}) years? old\b/gi)]
    .find((m) => !/\baccused\b[^.\n]{0,50}$/i.test(whole.slice(Math.max(0, m.index - 60), m.index)));
  const years = age ? +(age[1] ?? age[2]) : null;
  const person = known.person ?? (/\bpocso\b|protection of children from sexual/i.test(whole) || (years !== null && years < 18) ? "child"
    : years !== null || /\b(?:woman|she|her)\b/i.test(whole) ? "woman" : null);

  const happened = dateNear(lines, /\b(?:occurrence of offence|date of (?:the )?(?:incident|occurrence|offence)|(?:incident|offence|occurrence) (?:happened|took place|occurred))\b/i);
  const reported = dateNear(lines, /\binformation received at\b|\bf\.?i\.?r\.? (?:is |was )?(?:registered|lodged)\b|\breports? the matter\b|\bdate of (?:the )?f\.?i\.?r\b|\bf\.?i\.?r\.? no\b/i);
  const late = happened && reported ? Math.round((reported.date - happened.date) / DAY) : null;
  if (reported && !NOT.test(reported.line.slice(0, 40))) put(answers, "fir", "yes", reported.line);
  if (late !== null && late >= 0) put(answers, "prompt", late <= 2 ? "yes" : "no", `${happened.line} … ${reported.line}`);

  const reason = afterLabel(lines, /reasons? for delay in reporting(?: by the complainant ?\/ ?informant)?/i);
  if (reason) put(evidence, "delay", reason.value && !/^(?:nil|none|no|n\/?a|not (?:given|stated|applicable|mentioned)|-+)\b/i.test(reason.value) && !/^-*$/.test(reason.value) ? "yes" : "no", reason.line);
  const accused = afterLabel(lines, /details of known ?\/ ?suspected ?\/ ?unknown accused(?: with full particulars)?/i);
  if (accused?.value) put(evidence, "identity", /\bunknown\b|not known/i.test(accused.value) ? "no" : "yes", accused.line);

  for (const line of lines) {
    const date = datesIn(line)[0];
    for (const s of sentences(line)) {
      for (const [id, words, noAllowed, only] of STEP_RULES) {
        if (only && only !== person) continue;
        const answer = match(s, words, noAllowed);
        if (answer) put(answers, id, answer, s);
      }
      for (const [id, words, noAllowed, only] of PROOF_RULES) {
        if (only && only !== person) continue;
        const answer = match(s, words, noAllowed);
        // Sending samples is only half of the lab question, so a "yes" is left for the person to give.
        if (answer && !(id === "lab" && answer === "yes")) put(evidence, id, answer, s);
      }
      if (/\bstatement\b/i.test(s) || /\bcomplaint\b/i.test(s)) {
        if (/(?<!fe)\bmale (?:sub-?inspector|inspector|officer|constable|police)/i.test(s)) put(answers, "officer", "no", s);
        const woman = /\b(?:woman|women|lady|female|mahila) (?:police )?(?:sub-?inspector|inspector|officer|constable|asi|si)\b/i.test(s);
        if (woman && !LATER.test(s) && (person === "woman" || /plain clothes|civil(?:ian)? (?:dress|clothes)|not in uniform/i.test(s))) put(answers, "officer", "yes", s);
      }
      if (/\bfir\b names? the accused|\bnamed? as (?:the )?accused\b/i.test(s) && !NOT.test(s)) put(evidence, "identity", "yes", s);
      const examined = new RegExp(`\\b${PERSON}\\b[^.]{0,40}\\b(?:is |was )?(?:medically )?examined\\b|\\bmedical examination of (?:the )?${PERSON}`, "i").test(s) && !/accused[^.]{0,20}examined/i.test(s);
      if (examined && !NOT.test(s) && !LATER.test(s) && date && reported) {
        const days = Math.round((date - reported.date) / DAY);
        if (days >= 0) put(answers, "medical", days <= 1 ? "yes" : "late", line);
      }
      // This question has two parts, so both must be on the same line of the paper.
      if (person === "child" && /\b(?:woman|lady|female) (?:doctor|medical officer|gynaecologist)\b/i.test(s) && new RegExp(`\\b${ADULT}\\b[^.]{0,30}\\bpresent\\b|in the presence of [^.]{0,20}\\b${ADULT}\\b`, "i").test(line)) put(answers, "doctor", "yes", line);
      if (/\b(?:final report|charge-?sheet)\b/i.test(s) && reported && date && !LATER.test(s)) {
        const days = Math.round((date - reported.date) / DAY);
        if (!NOT.test(s)) put(answers, "investigation", days <= 62 ? "yes" : "late", line);
        else if (days > 62) put(answers, "investigation", "no", line);
      }
    }
  }
  const facts = readStory(whole.replace(FORM_WORDS, " "));
  if (late > 2 && !facts.some((f) => f.id === "delay")) facts.push({ id: "delay", label: "It was reported late", found: `${late} days between the incident and the report` });
  const dates = { happened: happened?.date ?? null, reported: reported?.date ?? null, days: late !== null && late >= 0 ? late : null };
  return { person, years, dates, answers, evidence, facts: late !== null && late <= 2 ? facts.filter((f) => f.id !== "delay") : facts };
}

// Why a file's text can't be used, or null when it can.
export function unreadable(text) {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  if (letters < 80) return "scan";
  const latin = text.match(/[a-z]/gi)?.length ?? 0;
  return latin / letters < 0.6 ? "language" : null;
}

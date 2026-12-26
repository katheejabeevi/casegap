// What happened, as a short list of facts. "words" finds them in the story.
// The page shows every fact it finds, so the person can remove or add any.
// Hindi words are in Roman letters, because many people type that way.
const time = "(?:day|week|month|year|din|hafte|mahin[ea]|saal)s?";

export const FACTS = [
  { id: "known", label: "They knew the accused", words: /\b(?:neighbou?r|uncle|cousin|relative|teacher|tutor|boss|manager|employer|co-?worker|colleague|friend|boyfriend|landlord|tenant|classmate|someone (?:she|he|they|i|we) (?:knew|knows?)|known to|padosi|chacha|rishtedaar|jaan ?pehchaan)\b/i },
  { id: "stranger", label: "The accused was a stranger", words: /\b(?:strangers?|unknown (?:man|men|person|people|boy|boys)|(?:never|not) seen (?:him|them) before|(?:did not|didn't|do not|don't) know (?:him|them|who)|anjaan)\b/i },
  { id: "group", label: "More than one accused", words: /\b(?:gang|(?:two|three|four|five|six|several|many|[2-9]) (?:\w+ )?(?:men|boys|people|persons|accused)|group of|along with (?:his|a|two|three) (?:\w+ )?friends?)\b/i },
  { id: "taken", label: "Taken away or kept somewhere", words: /\b(?:kidnapp?(?:ed|ing)?|abduct(?:ed|ion)?|took (?:her|him|me|them|the (?:child|girl|boy|woman)) (?:away|to)|taken (?:away|to (?:a|an|his|another))|locked|held captive|kept (?:her|him|me|them) (?:in|at|for)|confined|forced into|utha ?(?:kar|ke) le)\b/i },
  { id: "threat", label: "Threats were made", words: /\b(?:threat(?:s|en|ened|ening)?|blackmail(?:ed|ing)?|scared (?:her|him|me|them)|(?:he|they) (?:said|would) .{0,30}(?:kill|hurt|harm|beat)|dhamki|dhamkaya)\b/i },
  { id: "promise", label: "A promise of marriage", words: /\b(?:promis(?:e|ed|es|ing) (?:\w+ ){0,3}marr(?:y|iage)|said (?:he|they) (?:would|will) marry|pretext of marriage|shaa?di ka (?:vaada|wada|jhansa))\b/i },
  { id: "relationship", label: "The other side says there was a relationship or agreement", words: /\b(?:relationship|consensual|(?:says?|said|claims?|claimed) [^.]{0,30}consent(?:ed)?|love affair|dating|in love|says? (?:she|he|they|i) agreed|eloped?|went (?:with him )?willingly)\b/i },
  { id: "delay", label: "It was reported late", words: new RegExp(`\\b(?:(?:told|reported|complain(?:ed|t)|went to (?:the )?police|fir)\\b[^.]{0,60}\\b(?:${time}) (?:later|after|baad)|(?:told|reported|complained|went to (?:the )?police)\\b[^.]{0,40}\\b(?:only )?after (?:\\w+ ){1,3}${time}|(?:after|for|nearly|almost|about) (?:\\w+ ){1,2}${time}[^.]{0,60}\\b(?:told|reported|complain(?:ed|t)|police|fir|silent|nobody|anyone)|(?:told|reported|complained) late|(?:could not|couldn't|did not|didn't) (?:tell|report)[^.]{0,30}(?:for|until|till)|delay(?:ed)?|der se)\\b`, "i") },
  { id: "noinjury", label: "The doctor found no injuries", words: /\b(?:no (?:\w+ ){0,2}injur(?:y|ies)|without injur(?:y|ies)|(?:did not|didn't) find (?:any )?(?:\w+ )?injur(?:y|ies)|chot nahi)\b/i },
  { id: "changed", label: "The person or a witness changed or stopped their account in court", words: /\b(?:turned hostile|hostile|(?:changed|took back|withdrew) (?:\w+ ){0,2}(?:statement|account|story)|bayaan badal)\b/i },
  { id: "pregnancy", label: "Pregnancy", words: /\b(?:pregnan(?:t|cy)|garbhvati)\b/i },
  { id: "disability", label: "The person has a disability", words: /\b(?:disabled|disabilit(?:y|ies)|blind|deaf|can(?:not|'t) (?:hear|speak|see)|mentally (?:ill|challenged)|viklang|divyang)\b/i },
  { id: "died", label: "The person has died", words: /\b(?:(?:she|he|they|child|girl|boy|woman|victim|daughter|son|sister) (?:has |have |had |was |were )?(?:died|dead|passed away|murdered)|death of|mar gayi)\b/i },
];

// "Not told for two weeks" is still a delay, so a "not" before it is not checked.
const NEGATIVE = ["delay"];
// "She told her teacher" says who was told, not who did it.
const TOLD_BEFORE = /\b(?:told|tells|informed|asked|statements? of|and|supports?|with)\s+(?:(?:her|his|my|our|the|a|one|class|elder)\s+){0,3}$/i;
const NOT_BEFORE = /\b(?:not|no|never|without|nobody|nahi|didn't|wasn't|isn't|weren't|don't|doesn't)\b(?:\s+\w+){0,3}\s*$/i;

// Returns [{ id, label, found }], where "found" is the text that matched.
export function readStory(story) {
  const text = story.replace(/[’‘]/g, "'").replace(/\s+/g, " ");
  return FACTS.flatMap(({ id, label, words }) => {
    for (const match of text.matchAll(new RegExp(words.source, "gi"))) {
      const before = text.slice(0, match.index).split(/[.!?;,]|\bbut\b/).pop();
      if (id === "known" && (TOLD_BEFORE.test(before) || /^\s*(?:supports?|says|saw|reported)\b/i.test(text.slice(match.index + match[0].length)))) continue;
      if (NEGATIVE.includes(id) || !NOT_BEFORE.test(before)) return [{ id, label, found: match[0] }];
    }
    return [];
  });
}

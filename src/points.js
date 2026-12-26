// What courts looked at when similar cases succeeded or failed.
// good:   the answer that makes the case stronger (the rest is a gap)
// person: only for this checklist.  when / unless: only with / without this fact.
export const POINTS = [
  {
    id: "delay", when: "delay", title: "The reason for reporting late", question: "Is the reason for reporting late written down?",
    why: "A clear reason, written early, is what made courts accept a delay.",
    family: "Please write down why we could not come earlier.",
    pro: "Record the reason in the FIR or the first statement, with who can support it.",
  },
  {
    id: "account", unless: "died", title: "A steady account", question: "Is the account the same on the main points each time it was given?",
    why: "Courts have accepted one person's word when it stayed the same on the main points. Small differences are normal.",
    family: "Please read my statement back to me, so I can correct anything written wrongly.",
    pro: "Compare the FIR, the police statement and the magistrate statement. Deal with real differences openly. Never coach the person.",
  },
  {
    id: "told", unless: "died", title: "Someone was told", question: "Was a family member, teacher, friend or doctor told about it?",
    why: "The first person told can support the account.",
    family: "These are the people who were told first. Please take their statements.",
    pro: "List who was told, when, and in what words, and ask for their statements to be taken.",
  },
  {
    id: "medical", title: "Medical evidence", question: "Is there a medical report?",
    why: "A report can support the case. But no injuries does not mean nothing happened.",
    family: "Please give us a copy of the medical report.",
    pro: "Get the report and list the doctor as a witness. If there are no injuries, ask the doctor to explain in writing why that can happen.",
  },
  {
    id: "lab", title: "Lab tests, with a record of who held the samples", question: "Were samples sent to the lab quickly, with a record of who handled them?",
    why: "Cases have failed because samples were not tested, or nobody could show who had kept them.",
    family: "Were samples sent to the lab? On what date?",
    pro: "Ask for the seizure list, the dates samples were sent and received, the name of each person who held them, and any DNA report.",
  },
  {
    id: "age", person: "child", title: "Proof of the child's age", question: "Is there a birth certificate or school certificate that proves the child's age?",
    why: "If age is not proved, the child protection law may not apply.",
    family: "Here is the birth certificate or first school record. Please note it.",
    pro: "Follow section 94 of the Juvenile Justice Act: school or matriculation certificate first, then the municipal birth certificate, and a bone test only if there is neither. Call the person who keeps the record.",
  },
  {
    id: "identity", title: "Who did it", question: "Does the first complaint name the accused, or describe them clearly?",
    why: "Cases have failed because nobody could show that the right person was accused.",
    family: "Please add this name or description to the statement.",
    pro: "If the accused was a stranger, ask for an early identification parade. Make sure the question of identity is asked in court.",
  },
  {
    id: "support", title: "Other evidence that supports it", question: "Does anything else support the account, like another person, messages, video or call records?",
    why: "Support from another source makes the case harder to doubt.",
    family: "We have messages or know people who can help. Please record this.",
    pro: "Ask early for CCTV, phone and message records, because they can be deleted. Keep the original phone safe.",
  },
  {
    id: "witnesses", title: "Every important witness", question: "Have the police taken statements from everyone important?",
    why: "Courts have doubted cases where an important person was never called.",
    family: "These people know something. Please take their statements.",
    pro: "Compare the people named in the FIR with the witness list. Ask in writing for anyone left out, and note the reason if they are not called.",
  },
  {
    id: "dispute", good: "no", title: "An old dispute between the two sides", question: "Is there an old dispute between the two sides, about land, money or family?",
    why: "The other side may say the case is false because of it. It is better to be ready.",
    family: "Tell your lawyer about any old dispute now, even if it feels unrelated.",
    pro: "Find out about it early, tell the court openly, and rely on evidence that does not depend on either family.",
  },
  {
    id: "promise", when: "promise", title: "Proof the promise was false from the start", question: "Is there proof that the accused never meant to marry, like being engaged to someone else?",
    why: "Courts treat a false promise very differently from a real promise that was later broken.",
    family: "We have messages or other proof about the promise. Please record this.",
    pro: "Collect dated proof of what the accused knew and planned when the promise was made. Note how long the relationship lasted.",
  },
];

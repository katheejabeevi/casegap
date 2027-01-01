# CaseGap

**Justice should not fail because of a mistake courts have seen before.**

No lawyer can remember every past case. Upload the FIR and tell CaseGap what happened. It finds similar Supreme Court cases, why they failed or succeeded, and what that means for yours.

It is for lawyers, families and NGOs in India, in the first days of a case about sexual violence against a child or a woman. It compares with 99 Supreme Court cases so far, not every past case.

- **Gaps:** what was missed when similar cases failed, and where your case stands on the same point.
- **Strengths:** what helped similar cases succeed, and is in your case too.
- **Similar cases:** the closest ones that failed and that succeeded, side by side with yours, with the court's own words and a link.
- **Legal steps:** what is missing or late, and what to ask for next.

CaseGap shows a short summary of the FIR first, with the line each answer came from. It asks only about what the paper and your words leave out. You can also start without a paper.

A case like this may have been lost before. CaseGap is there so this one isn't lost the same way.

It never gives a chance of winning. A similar case does not mean the same result.

With Irys, each gap is saved to the shared blackboard as a critical open item. Irys then reports the work as unfinished until every gap is closed with a note of what shows it was fixed. An AI agent on the same case can't skip over a gap.

## Demo

https://github.com/user-attachments/assets/e59a33dd-cf0e-4637-ac3b-668c7a8f81f1

## Try it

Open `index.html` in a browser and choose **Try it with an invented FIR**.

It reads typed PDF, Word (.docx) and text files in English. Nothing leaves the browser: word rules read the paper and the story, no AI is used, and you can correct every answer and fact. Neither the paper nor the story is included in anything you copy. A step the paper does not mention is shown as "not known yet", never as missing.

To use it with Irys (Node 20 or later):

```sh
npm install
npm run demo                                  # an invented case, start to finish
node bin/casegap.js save answers.json         # answers copied from the page
node bin/casegap.js status <blackboard>
node bin/casegap.js close <blackboard> medical "Report dated 3 May, page 2"
```

## Where the judgments come from

The 110 judgments in `src/cases.js` come from the [Indian Supreme Court Judgments](https://registry.opendata.aws/indian-supreme-court-judgments/) open dataset (CC BY 4.0), managed by Dattam Labs, accessed on 26 and 27 December 2026. Claude, an AI, read the headnote and key parts of each one and wrote the summaries. 99 of them are used for comparison. `npm run verify:quotes` downloads each judgment again and checks that all 315 quotes appear in it. It needs Python 3 and `pdftotext`.

A second list, `src/wider.js`, has 27 more cases that `scripts/build-wider.py` matched with word rules. Nobody has read them, so the page labels them and gives no reasons for them. On the 99 comparison cases that were read, the rule for the result was right in 80, unclear in 18 and wrong in 1. Unclear cases are left out of the list, but a label in it can still be wrong.

The tool never asks an AI for a case at run time, so it can't make up a citation.

Other projects, such as NyayaCheck and Praman, check citations that are already in a draft. CaseGap works the other way round: it starts from a new case and leads to past ones.

## Limits

- This is information, not legal advice. No lawyer has reviewed it yet.
- This is a small set, chosen by reading and not by a full search. The reasons are a short version of what the court wrote, and courts usually give several reasons together. Three steps on the women's list and one on the child's list have no case yet, and the page says so.
- The women's list covers rape and similar offences. It doesn't cover stalking, dowry or cruelty by a husband.
- Many judgments use the older law (CrPC and IPC). BNSS and BNS replaced those on 1 July 2024.
- The sections of law were read on public websites, not in the official Gazette.
- It can't read scans, photos, or papers in Hindi and other languages yet. We tested it on invented papers only, so real FIRs may use words it misses.
- It is in English. The story box also knows a few Hindi words in Roman letters. It matches words, so it can miss facts or get them wrong.
- Links go to the court's site where we found one, and otherwise to Indian Kanoon or Verdictum. 69 open a search, because we did not find a direct link.
- Some judgments print the names of the people harmed. Please never repeat them. Some older ones also use words about women that courts should not use today.

## Code

| Path | What it does |
|---|---|
| `src/steps.js` | the two checklists, with law and wording |
| `src/facts.js` | finds facts in the story |
| `src/paper.js` | finds answers in a case paper |
| `src/summary.js` | writes the short summary of the paper |
| `web/files.js` | opens PDF, Word and text files in the browser |
| `src/points.js` | the questions about proof |
| `src/cases.js` | the judgments that were read |
| `src/wider.js` | the judgments matched by word rules |
| `src/gaps.js` | turns the checklist into missing steps |
| `src/compare.js` | compares the case with past ones |
| `src/irys.js` | saves, checks and closes gaps on an Irys blackboard |
| `web/template.html` | the page; `npm run build:web` turns it into `index.html` |


Run the tests with `npm test`. They include the real Irys Blackboard server.

Every example is invented. Please don't put real names or case papers in this repository.

Built with help from Claude (Anthropic). MIT licence for the code. The built page includes [PDF.js](https://mozilla.github.io/pdf.js/) (Apache 2.0).

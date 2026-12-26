#!/usr/bin/env python3
"""Builds src/wider.js: Supreme Court cases found by word rules, not read by hand.

Usage: build-wider.py --meta <folder of year.parquet> --text <folder of year/path_EN.txt> [--check]
Both come from the open dataset (see README). Needs pandas.
--check compares the rules with the cases that were read by hand.
"""
import argparse
import json
import re
import subprocess
from collections import Counter
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
# fact: (words, how many times they must appear)
RULES = {
    "taken": (r"abduct|kidnap|confine[dm]|captive", 4),
    "group": (r"gang[- ]?rape|376 ?\(2\) ?\(g\)|376-?D\b", 3),
    "promise": (r"promised? (?:of|to) marr|false promise", 3),
    "delay": (r"delay (?:of [^.]{0,30})?in (?:lodg|regist|fil|report)|delayed (?:FIR|F\.I\.R|complaint)", 2),
    "pregnancy": (r"pregnan", 4),
    "disability": (r"mentally (?:retard|challeng|ill|disab|impair)|mental retard|deaf|disabilit", 4),
    "died": (r"post[- ]?mortem|deceased", 8),
}
STATE = r"^(?:THE )?(?:STATE|GOVT|UNION|C\.?B\.?I)"
# Titles that could point to a victim are skipped.
PRIVATE = r"\bX+\b|XYZ|MOTHER|FATHER|MINOR|VICTIM|PROSECUTRIX|COMPLAINANT|^MS\b|^MISS\b|^SMT|^KUM"
# Left out by hand after a check.
LEFT_OUT = {"2025 INSC 331", "2025 INSC 561"}


def facts_in(text):
    return [fact for fact, (words, least) in RULES.items() if len(re.findall(words, text, re.I)) >= least]


def result_of(title, outcome, text):
    """succeeded = the conviction stood; None = the rule can't tell."""
    first, _, second = title.partition(" versus ")
    ending = text[-3500:]
    if re.search(r"remand|re-?trial|fresh trial|de novo|decide (?:it )?afresh", ending, re.I):
        return None
    freed = re.search(r"acquit|set at liberty", ending, re.I)
    if re.match(STATE, first, re.I):
        if outcome == "Dismissed":
            return "failed"
        restored = re.search(r"set aside|restor", ending, re.I)
        return "succeeded" if "allowed" in outcome.lower() and restored else None
    if outcome == "Dismissed":
        return "succeeded"
    return "failed" if outcome in ("Appeal(s) allowed", "Case Allowed") and freed else None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--meta", type=Path, required=True)
    parser.add_argument("--text", type=Path, required=True)
    parser.add_argument("--check", action="store_true")
    options = parser.parse_args()

    script = f"import('{ROOT}/src/cases.js').then((m) => console.log(JSON.stringify(m.CASES)))"
    read = {c["path"]: c for c in json.loads(subprocess.check_output(["node", "-e", script])).values()}
    meta = pd.concat(pd.read_parquet(f) for f in options.meta.glob("*.parquet")).drop_duplicates("path").set_index("path")
    found, checks = [], Counter()
    for file in sorted(options.text.glob("*/*_EN.txt")):
        path = file.name.removesuffix("_EN.txt")
        if path not in meta.index:
            continue
        text = re.sub(r"\s+", " ", file.read_text(errors="ignore"))
        row = meta.loc[path]
        title, outcome = str(row.title), str(row.disposal_nature)
        if path in read:
            if "factors" in read[path]:
                truth = "succeeded" if read[path]["effect"] == "survived" else "failed"
                guess = result_of(title, outcome, text)
                checks["result unclear" if guess is None else "result right" if guess == truth else "result wrong"] += 1
                for fact in RULES:
                    checks[f"{fact}: rule {'yes' if fact in facts_in(text) else 'no'}, by hand {'yes' if fact in read[path]['facts'] else 'no'}"] += 1
            continue
        if len(re.findall(r"APPELLATE JURISDICTION", text, re.I)) > 1:
            continue  # two judgments in one file, so the rules could read the wrong one
        hits = len(re.findall(r"POCSO|prosecutrix|\brape|376", text, re.I))
        if hits < 15 or hits / len(text) * 10000 < 4 or not re.search(r"convict|acquit", text[:6000], re.I):
            continue
        first, _, second = title.partition(" versus ")
        against_state = re.match(STATE, first, re.I) or re.search(r"\bSTATE\b|INSPECTOR|POLICE|GOVT", second, re.I)
        if not against_state or re.search(PRIVATE, title, re.I) or row.case_id in LEFT_OUT:
            continue
        facts, result = facts_in(text), result_of(title, outcome, text)
        if not facts or not result:
            continue
        name = re.sub(r"\s+", " ", title.replace(" versus ", " v. ")).title().replace(" V. ", " v. ").replace(" Of ", " of ").replace(" And ", " and ").replace("'S", "'s")
        day = "-".join(reversed(str(row.decision_date).split("-")))
        found.append({"name": name, "date": day, "insc": row.case_id, "scr": row.citation, "result": result, "facts": facts})
    if options.check:
        print("\n".join(f"{name}: {n}" for name, n in sorted(checks.items())))
        return
    found = list({c["name"]: c for c in found}.values())
    found.sort(key=lambda c: c["date"], reverse=True)
    lines = "\n".join(f"  {json.dumps(c, ensure_ascii=False)}," for c in found)
    (ROOT / "src/wider.js").write_text(
        "// Made by scripts/build-wider.py with word rules. Nobody has read these for CaseGap.\n"
        f"export const WIDER = [\n{lines}\n];\n")
    print(len(found), "cases;", Counter(c["result"] for c in found), Counter(f for c in found for f in c["facts"]))


main()

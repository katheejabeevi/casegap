"""Checks every quote in src/cases.js against the Supreme Court's published text.

Source: the open dataset "Indian Supreme Court Judgments" on AWS (CC-BY-4.0).
Usage:  verify-quotes.py [--text-dir DIR]   (DIR caches the extracted text)
Needs:  node, pdftotext
"""
import argparse, collections, json, pathlib, re, subprocess, sys, tarfile, tempfile, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
TAR = "https://indian-supreme-court-judgments.s3.ap-south-1.amazonaws.com/data/tar/year={0}/english/english.tar"


def load_cases():
    code = "import('./src/cases.js').then(m => console.log(JSON.stringify(m.CASES)))"
    return json.loads(subprocess.check_output(["node", "-e", code], cwd=ROOT))


def download(year, paths, folder):
    wanted = set(paths)
    with urllib.request.urlopen(TAR.format(year), timeout=300) as response, tarfile.open(fileobj=response, mode="r|") as tar:
        for member in tar:
            path = pathlib.Path(member.name).name.removesuffix("_EN.pdf")
            if path in wanted:
                pdf = tar.extractfile(member).read()
                subprocess.run(["pdftotext", "-layout", "-", folder / f"{path}.txt"], input=pdf, check=True)
                wanted.discard(path)
                if not wanted:
                    return


def squash(text):
    """Drops spaces, punctuation and the single letters A to H printed in the page margin."""
    text = text.replace("ﬁ", "fi").replace("ﬂ", "fl").replace("ﬀ", "ff").replace("ﬃ", "ffi")
    return re.sub(r"[^a-z0-9]", "", re.sub(r"\b[A-Ha-h]\b", "", text).lower())


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--text-dir", type=pathlib.Path, default=pathlib.Path(tempfile.gettempdir()) / "casegap-text")
    folder = parser.parse_args().text_dir
    folder.mkdir(parents=True, exist_ok=True)
    cases = load_cases()
    missing = collections.defaultdict(list)
    for case in cases.values():
        if not (folder / f"{case['path']}.txt").exists():
            missing[case["insc"][:4]].append(case["path"])
    for year, paths in missing.items():
        download(year, paths, folder)
    failed = total = 0
    for key, case in cases.items():
        text = squash((folder / f"{case['path']}.txt").read_text(errors="ignore"))
        for quote in [case["quote"], *(factor["quote"] for factor in case.get("factors", []))]:
            total += 1
            if squash(quote) not in text:
                failed += 1
                print("NOT FOUND", key, case["insc"], quote)
    print(f"{total - failed} of {total} quotes found in {len(cases)} published judgments")
    return 1 if failed else 0


sys.exit(main())

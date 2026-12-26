// Puts the cases, steps and engine into the page, so the tool is one file.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildSync } from "esbuild";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const plain = (path) => read(path).replace(/^import .*\n/gm, "").replace(/^export /gm, "");
const engine = ["src/cases.js", "src/steps.js", "src/gaps.js", "src/facts.js", "src/paper.js", "src/summary.js", "src/points.js", "src/wider.js", "src/compare.js"].map(plain).join("\n");
const example = JSON.stringify(read("examples/invented-fir.txt"));
const reader = buildSync({
  entryPoints: [fileURLToPath(new URL("../web/files.js", import.meta.url))],
  bundle: true, write: false, minify: true, format: "iife", globalName: "PaperFiles", target: "es2022", platform: "browser",
  define: { "import.meta.url": '"https://unused.invalid/"' }, logLevel: "error",
}).outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const page = read("web/template.html")
  .replace("/* PAPER FILES */", () => reader)
  .replace("/* ENGINE */", () => engine)
  .replace("/* EXAMPLE */", () => `const EXAMPLE = ${example};`);
writeFileSync(new URL("../index.html", import.meta.url), page);

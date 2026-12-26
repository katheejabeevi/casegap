// Turns a chosen file into text, inside the browser. Nothing is sent anywhere.
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.min.mjs";
import * as worker from "pdfjs-dist/legacy/build/pdf.worker.min.mjs";

globalThis.pdfjsWorker = worker; // run inside the page, so no second file is needed
const MOST_PAGES = 80;

async function pdfText(bytes) {
  const task = pdfjs.getDocument({ data: bytes, useSystemFonts: true, isEvalSupported: false, disableFontFace: true, verbosity: 0 });
  const doc = await task.promise;
  let text = "";
  for (let n = 1; n <= Math.min(doc.numPages, MOST_PAGES); n += 1) {
    const { items } = await (await doc.getPage(n)).getTextContent();
    for (const item of items) text += item.str + (item.hasEOL ? "\n" : "");
    text += "\n";
  }
  await task.destroy();
  return text;
}

// A .docx file is a zip. This finds word/document.xml in it and unpacks it.
async function docxText(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error("not a Word file");
  let at = view.getUint32(end + 16, true);
  for (let i = view.getUint16(end + 10, true); i > 0; i -= 1) {
    const nameLength = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    if (name === "word/document.xml") {
      const local = view.getUint32(at + 42, true);
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const packed = bytes.subarray(start, start + view.getUint32(at + 20, true));
      const stream = view.getUint16(at + 10, true) === 0 ? new Blob([packed]).stream() : new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      const xml = new DOMParser().parseFromString(await new Response(stream).text(), "application/xml");
      const words = (node) => [...node.getElementsByTagName("*")].map((e) => (e.localName === "t" ? e.textContent : e.localName === "tab" || e.localName === "br" ? " " : "")).join("");
      const lines = [];
      const walk = (node) => {
        for (const child of node.children) {
          if (child.localName === "p") lines.push(words(child));
          else if (child.localName === "tr") lines.push([...child.children].filter((c) => c.localName === "tc").map(words).join(": "));
          else walk(child);
        }
      };
      walk(xml.documentElement);
      return lines.join("\n\n");
    }
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  throw new Error("not a Word file");
}

export async function fileText(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const starts = String.fromCharCode(...bytes.subarray(0, 5));
  if (starts === "%PDF-") return pdfText(bytes);
  if (starts.startsWith("PK")) return docxText(bytes);
  if (/^text\//.test(file.type) || /\.txt$/i.test(file.name)) return new TextDecoder().decode(bytes);
  throw Object.assign(new Error("kind"), { reason: /^image\//.test(file.type) ? "scan" : "kind" });
}

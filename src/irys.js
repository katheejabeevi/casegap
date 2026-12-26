// Saves the gaps to an Irys blackboard, through the real Irys MCP server.
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { compare } from "./compare.js";
import { findGaps } from "./gaps.js";

const require = createRequire(import.meta.url);
const manifest = require.resolve("@iqidis/blackboard-mcp/package.json");
const server = join(dirname(manifest), Object.values(require(manifest).bin)[0]);
const mark = (stepId) => `[casegap:${stepId}]`;

export async function withIrys(projectDir, work) {
  const client = new Client({ name: "casegap", version: "0.5.0" });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [server],
      cwd: projectDir,
      env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir, BLACKBOARD_MCP_OUTPUT: "json" },
    }),
  );
  const call = async (name, args) => {
    const { content, isError } = await client.callTool({ name, arguments: args });
    if (isError) throw new Error(`${name}: ${content[0].text}`);
    const result = JSON.parse(content[0].text);
    if (result.error) throw new Error(`${name}: ${result.error}`);
    return result;
  };
  try {
    return await work(call);
  } finally {
    await client.close();
  }
}

// Legal steps that are missing, then proof that is missing, in one shape.
export function openItems(input) {
  const cite = (c, note) => `${c.name}, ${c.insc} (${note}): ${c.link}`;
  const steps = findGaps(input).gaps.map((g) => ({
    id: g.id, title: g.title, status: g.status, next: g.pro, law: g.law,
    cases: g.cases.map((c) => cite(c, c.effect)),
  }));
  const proof = compare(input).gaps.map((g) => ({
    id: `proof-${g.id}`, title: g.title, status: g.status, next: g.pro,
    cases: g.cases.map((c) => cite(c, `${c.factor.side}: ${c.factor.text}`)),
  }));
  return [...steps, ...proof];
}

// Each gap becomes a critical signal. Irys does not call the work finished
// while one is open, so no agent can write a final answer that hides a gap.
// Strengths are saved as plain notes. The story itself is never saved.
export async function saveGaps(call, input, task = "New case: what is missing, and what helped similar cases?") {
  const gaps = openItems(input);
  const { strengths } = compare(input);
  const { blackboard_id } = await call("bb_create", { task });
  for (const gap of gaps) {
    await call("bb_add_entries", {
      blackboard_id,
      entries: [{
        type: "gap",
        label: gap.title,
        content: [`${gap.title}: ${gap.status}.`, ...(gap.law ? [`Law: ${gap.law}.`] : []), `Next: ${gap.next}`,
          gap.cases.length ? `Past judgments: ${gap.cases.join("; ")}` : "No checked judgment for this yet."].join("\n"),
        confidence: gap.status === "find out" ? 0.5 : 0.9,
        tags: ["casegap", gap.id],
      }],
    });
    const { deduped } = await call("bb_add_signal", {
      blackboard_id, signal_type: "convergence_gap", priority: "critical",
      content: `${mark(gap.id)} ${gap.title}: ${gap.status}`,
    });
    if (deduped) throw new Error(`Irys merged "${gap.id}" with another gap`);
  }
  for (const point of strengths) {
    await call("bb_add_entries", {
      blackboard_id,
      entries: [{
        type: "observation", label: `Strength: ${point.title}`, tags: ["casegap", "strength", point.id],
        content: [point.why, ...point.cases.map((c) => `${c.name}, ${c.insc}: ${c.factor.text} ${c.link}`)].join("\n"),
      }],
    });
  }
  return { blackboard_id, gaps, strengths };
}

export const status = (call, blackboard_id) => call("bb_convergence", { blackboard_id });

export async function closeGap(call, blackboard_id, stepId, proof) {
  if (!proof?.trim()) throw new Error("Say what shows this step is now done");
  const signal = (await status(call, blackboard_id)).critical_signals.find((s) => s.content.startsWith(mark(stepId)));
  if (!signal) throw new Error(`No open gap called "${stepId}"`);
  await call("bb_add_entries", {
    blackboard_id,
    entries: [{ type: "observation", label: `Closed: ${stepId}`, content: proof, tags: ["casegap", stepId], addresses_signals: [signal.id] }],
  });
}

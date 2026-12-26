#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { closeGap, saveGaps, status, withIrys } from "../src/irys.js";

const HELP = `casegap save <answers.json>            save the gaps to a new Irys blackboard
casegap status <blackboard>            show the gaps that are still open
casegap close <blackboard> <step> "<what shows it is done>"

Run it in the project folder where you use Irys.`;

const [command, ...args] = process.argv.slice(2);
const actions = {
  async save(call, file) {
    const { blackboard_id, gaps, strengths } = await saveGaps(call, JSON.parse(readFileSync(file, "utf8")));
    console.log(`Saved ${gaps.length} gaps and ${strengths.length} strengths to blackboard ${blackboard_id}`);
    for (const gap of gaps) console.log(`  ${gap.id}: ${gap.title} (${gap.status}), ${gap.cases.length} past judgments`);
  },
  async status(call, id) {
    const { converged, critical_signals } = await status(call, id);
    console.log(converged ? "Finished: Irys sees no open gaps." : `Not finished: ${critical_signals.length} gaps still open.`);
    for (const signal of critical_signals) console.log(`  ${signal.content}`);
  },
  async close(call, id, step, proof) {
    await closeGap(call, id, step, proof);
    console.log(`Closed ${step}.`);
  },
};

if (!Object.hasOwn(actions, command ?? "") || !args[0]) {
  console.log(HELP);
  process.exitCode = 2;
} else {
  try {
    await withIrys(process.cwd(), (call) => actions[command](call, ...args));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

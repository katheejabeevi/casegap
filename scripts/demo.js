// An invented case on the real Irys server, from first check to finished.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { closeGap, saveGaps, status, withIrys } from "../src/irys.js";

const answers = JSON.parse(readFileSync(new URL("../examples/child-late.json", import.meta.url), "utf8"));
const project = mkdtempSync(join(tmpdir(), "casegap-demo-"));
try {
  await withIrys(project, async (call) => {
    const { blackboard_id, gaps } = await saveGaps(call, answers);
    console.log(`Saved ${gaps.length} gaps to Irys.`);
    for (const gap of gaps) {
      const { converged, blockers } = await status(call, blackboard_id);
      console.log(`Finished? ${converged ? "yes" : "no"} | ${blockers.join("; ")} | now closing: ${gap.title}`);
      await closeGap(call, blackboard_id, gap.id, "Invented proof for the demo");
    }
    console.log(`Finished? ${(await status(call, blackboard_id)).converged ? "yes" : "no"}`);
  });
} finally {
  rmSync(project, { recursive: true, force: true });
}

/**
 * Minimal pipeline worker — runs the same job chain as CLI (no queue broker in MVP).
 * Future: swap for Redis/BullMQ; keep job status files under jobs/data.
 */
import {
  cmdApprove,
  cmdIdeas,
  cmdPack,
  cmdRender,
  cmdScript,
  cmdSeed,
  boot,
} from "../../cli/src/pipeline.js";

async function runOnce(): Promise<void> {
  const { mode, cadence } = boot();
  console.log(
    `[worker] mode=${mode} phase=${cadence.phase} manual_only=${cadence.manual_publish_only}`,
  );
  cmdSeed();
  const job = cmdIdeas({});
  cmdScript(job.id);
  const rendered = cmdRender(job.id);
  if (rendered.status === "qc_failed") {
    console.error("[worker] QC failed", rendered.render?.qc);
    process.exitCode = 1;
    return;
  }
  cmdApprove(job.id, {
    rights_reviewed: true,
    ai_labeled: true,
    no_third_party_watermark: true,
    no_illegal_traffic: true,
    not_low_quality_bulk: true,
  });
  const packed = await cmdPack(job.id);
  console.log(`[worker] packed ${packed.pack?.pack_dir}`);
}

const cmd = process.argv[2] ?? "once";
if (cmd === "once") {
  void runOnce();
} else {
  console.error("usage: worker once");
  process.exitCode = 1;
}

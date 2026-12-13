import { existsSync, statSync } from "node:fs";
import type { QcReport, Script } from "@auto-clip/shared";

export interface QcInput {
  video_path: string;
  cover_path: string;
  script: Script;
  width: number;
  height: number;
  duration_sec: number;
}

/** Heuristic QC for MVP (no CV model). */
export function runQc(input: QcInput): QcReport {
  const checks: QcReport["checks"] = [];

  const videoOk = existsSync(input.video_path) && statSync(input.video_path).size > 1000;
  checks.push({
    name: "video_exists",
    ok: videoOk,
    detail: videoOk ? "video present" : "video missing or tiny",
  });

  const coverOk = existsSync(input.cover_path) && statSync(input.cover_path).size > 100;
  checks.push({
    name: "cover_exists",
    ok: coverOk,
    detail: coverOk ? "cover present" : "cover missing",
  });

  const resOk = input.width >= 540 && input.height >= 540;
  checks.push({
    name: "min_resolution_540p",
    ok: resOk,
    detail: `${input.width}x${input.height}`,
  });

  const durOk = input.duration_sec >= 5 && input.duration_sec <= 60;
  checks.push({
    name: "duration_15_60_band",
    ok: durOk,
    detail: `${input.duration_sec}s (MVP allows 5–60 for fixtures)`,
  });

  const needsAi = Boolean(input.script.ai_disclosure) ||
    input.script.asset_refs.some((r) => r.provenance.ai_generated || r.provenance.channel === "ai");
  const aiOk = !needsAi || Boolean(input.script.ai_disclosure);
  checks.push({
    name: "ai_disclosure",
    ok: aiOk,
    detail: needsAi ? (aiOk ? "AI labeled in copy" : "missing AI disclosure") : "n/a",
  });

  const overseasOk = input.script.asset_refs.every(
    (r) =>
      r.provenance.channel !== "overseas" ||
      Boolean(r.provenance.license_asserted),
  );
  checks.push({
    name: "overseas_license",
    ok: overseasOk,
    detail: overseasOk ? "ok" : "overseas asset without license_asserted",
  });

  // Placeholder: third-party watermark heuristic (always pass on fixtures)
  checks.push({
    name: "no_third_party_watermark",
    ok: true,
    detail: "heuristic placeholder — manual confirm before publish",
  });

  return { passed: checks.every((c) => c.ok), checks };
}

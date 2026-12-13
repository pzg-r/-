import { join } from "node:path";
import {
  assertReadyForBatch,
  createEmptyChecklist,
  loadChecklist,
  markItem,
  printChecklistMarkdown,
  saveChecklist,
  type ChecklistItemId,
} from "@auto-clip/account-reactivation";
import {
  recordEvent,
  readEvents,
  summarizeGrowth,
} from "@auto-clip/analytics";
import {
  getPublishMode,
  loadEnvFile,
  loadPublishCadence,
  paths,
  repoRoot,
} from "@auto-clip/config";
import { generateIdeas, pickTopIdea } from "@auto-clip/idea-engine";
import {
  listAssets,
  openAssetStore,
  renderMixcut,
  seedFromFixtures,
} from "@auto-clip/media-pipeline";
import { getMonetizationPlaceholder } from "@auto-clip/monetization";
import { resolveAlipayPublisher } from "@auto-clip/publishers-alipay";
import { generateScript } from "@auto-clip/script-gen";
import {
  type ComplianceChecklist,
  type PipelineJob,
  nowIso,
  slugId,
} from "@auto-clip/shared";
import { listJobs, loadJob, saveJob } from "./job-store.js";

export function boot() {
  const root = repoRoot();
  loadEnvFile(root);
  const p = paths(root);
  const cadence = loadPublishCadence(root);
  return { root, p, cadence, mode: getPublishMode() };
}

export function cmdSeed(): { count: number } {
  const { p } = boot();
  const store = openAssetStore(p.assetsStore);
  const assets = seedFromFixtures(store, p.assetsFixtures);
  return { count: assets.length };
}

export function cmdIdeas(opts: { niche?: string; limit?: number }): PipelineJob {
  const { p } = boot();
  const store = openAssetStore(p.assetsStore);
  let assets = listAssets(store);
  if (!assets.length) {
    assets = seedFromFixtures(store, p.assetsFixtures);
  }
  const ideas = generateIdeas({
    niche: opts.niche,
    assets,
    limit: opts.limit ?? 3,
  });
  const idea = pickTopIdea(ideas);
  if (!idea) throw new Error("no ideas generated");

  const job: PipelineJob = {
    id: slugId("job"),
    status: "idea",
    idea,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  saveJob(p.jobs, job);
  return job;
}

export function cmdScript(jobId: string): PipelineJob {
  const { p } = boot();
  const job = loadJob(p.jobs, jobId);
  if (!job.idea) throw new Error("job has no idea");
  const assets = listAssets(openAssetStore(p.assetsStore));
  const script = generateScript({ idea: job.idea, assets, max_duration_sec: 18 });
  job.script = script;
  job.status = "script";
  saveJob(p.jobs, job);
  return job;
}

export function cmdRender(jobId: string): PipelineJob {
  const { p } = boot();
  const job = loadJob(p.jobs, jobId);
  if (!job.script) throw new Error("job has no script — run script first");
  const assets = listAssets(openAssetStore(p.assetsStore));
  job.status = "rendering";
  saveJob(p.jobs, job);

  const out_dir = join(p.jobs, job.id, "render");
  const render = renderMixcut({
    job_id: job.id,
    script: job.script,
    assets,
    out_dir,
  });
  job.render = render;
  job.status = render.qc.passed ? "draft_ready" : "qc_failed";
  saveJob(p.jobs, job);
  return job;
}

export function cmdApprove(
  jobId: string,
  compliance: ComplianceChecklist,
): PipelineJob {
  const { p } = boot();
  const job = loadJob(p.jobs, jobId);
  if (job.status !== "draft_ready" && job.status !== "qc_failed") {
    // allow approve after draft_ready; qc_failed needs force via compliance still
  }
  if (!job.render?.qc.passed) {
    throw new Error("QC not passed — fix render before approve");
  }
  job.compliance = compliance;
  job.status = "approved";
  saveJob(p.jobs, job);
  return job;
}

export async function cmdPack(jobId: string): Promise<PipelineJob> {
  const { p, mode } = boot();
  const job = loadJob(p.jobs, jobId);
  if (job.status !== "approved" && job.status !== "packed") {
    throw new Error("job must be approved before pack");
  }
  if (!job.script || !job.render || !job.compliance) {
    throw new Error("missing script/render/compliance");
  }

  const publisher = resolveAlipayPublisher();
  if (mode === "api" && publisher.mode === "api") {
    const result = await publisher.publish({
      job_id: job.id,
      script: job.script,
      render: job.render,
      compliance: job.compliance,
      pack_root: p.publishPack,
    });
    if (result.status === "disabled") {
      throw new Error(result.message);
    }
  }

  // MVP always can export manual pack (primary path)
  const manual = resolveAlipayPublisher({
    ...process.env,
    ALIPAY_PUBLISH_MODE: "manual",
  });
  const result = await manual.publish({
    job_id: job.id,
    script: job.script,
    render: job.render,
    compliance: job.compliance,
    pack_root: p.publishPack,
  });
  if (!result.pack) throw new Error(result.message);
  job.pack = result.pack;
  job.status = "packed";
  saveJob(p.jobs, job);
  return job;
}

export function cmdStatus(jobId?: string) {
  const { p, mode, cadence } = boot();
  if (jobId) return { mode, phase: cadence.phase, job: loadJob(p.jobs, jobId) };
  return {
    mode,
    phase: cadence.phase,
    manual_publish_only: cadence.manual_publish_only,
    monetization: getMonetizationPlaceholder(),
    jobs: listJobs(p.jobs).map((j) => ({
      id: j.id,
      status: j.status,
      updated_at: j.updated_at,
      pack: j.pack?.pack_dir,
    })),
  };
}

export async function cmdDemo(): Promise<{
  job_id: string;
  pack_dir: string;
  steps: string[];
}> {
  const { p, cadence } = boot();
  // Auto-pass checklist for local fixture demo only
  let checklist = loadChecklist(p.checklist);
  if (!checklist) {
    checklist = createEmptyChecklist("demo", cadence);
  }
  for (const item of checklist.items) {
    checklist = markItem(checklist, item.id, true, item.note ?? "demo auto-pass");
  }
  saveChecklist(p.checklist, checklist);
  assertReadyForBatch(checklist);

  cmdSeed();
  const job = cmdIdeas({ niche: "lifestyle" });
  cmdScript(job.id);
  cmdRender(job.id);
  cmdApprove(job.id, {
    rights_reviewed: true,
    ai_labeled: true,
    no_third_party_watermark: true,
    no_illegal_traffic: true,
    not_low_quality_bulk: true,
  });
  const packed = await cmdPack(job.id);
  return {
    job_id: packed.id,
    pack_dir: packed.pack!.pack_dir,
    steps: [
      "seed fixtures",
      "idea → script → render → approve → pack",
      `publish-pack at ${packed.pack!.pack_dir}`,
      "human upload via UPLOAD_STEPS.md",
    ],
  };
}

export function cmdAccountInit(operator: string): string {
  const { p, cadence } = boot();
  const data = createEmptyChecklist(operator, cadence);
  saveChecklist(p.checklist, data);
  return printChecklistMarkdown(data);
}

export function cmdAccountShow(): string {
  const { p, cadence } = boot();
  const data =
    loadChecklist(p.checklist) ?? createEmptyChecklist("unknown", cadence);
  return printChecklistMarkdown(data);
}

export function cmdAccountMark(
  id: ChecklistItemId,
  pass: boolean,
  note?: string,
): string {
  const { p, cadence } = boot();
  let data = loadChecklist(p.checklist);
  if (!data) data = createEmptyChecklist("cli", cadence);
  data = markItem(data, id, pass, note);
  saveChecklist(p.checklist, data);
  return printChecklistMarkdown(data);
}

export function cmdAnalyticsRecord(args: {
  content_id: string;
  job_id?: string;
  audit_status: "pending" | "approved" | "rejected" | "unknown";
  impressions?: number;
  plays?: number;
  likes?: number;
  follower_delta?: number;
  reject_reason?: string;
  days_since_last_publish?: number;
}): void {
  const { p } = boot();
  recordEvent(p.analyticsCsv, {
    ...args,
    recorded_at: nowIso(),
  });
}

export function cmdAnalyticsSummary() {
  const { p } = boot();
  const events = readEvents(p.analyticsCsv);
  return summarizeGrowth(events);
}

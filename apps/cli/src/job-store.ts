import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { PipelineJob } from "@auto-clip/shared";
import { nowIso } from "@auto-clip/shared";

export function ensureJobDir(dir: string): void {
  mkdirSync(dir, { recursive: true });
}

export function saveJob(dir: string, job: PipelineJob): void {
  ensureJobDir(dir);
  job.updated_at = nowIso();
  writeFileSync(join(dir, `${job.id}.json`), JSON.stringify(job, null, 2) + "\n");
}

export function loadJob(dir: string, id: string): PipelineJob {
  const path = join(dir, `${id}.json`);
  if (!existsSync(path)) throw new Error(`job not found: ${id}`);
  return JSON.parse(readFileSync(path, "utf8")) as PipelineJob;
}

export function listJobs(dir: string): PipelineJob[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json") && f.startsWith("job_"))
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as PipelineJob)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

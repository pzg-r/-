import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  appendFileSync,
} from "node:fs";
import { dirname } from "node:path";
import type { AnalyticsEvent, IdeaFeedbackLike } from "./types.js";
import { nowIso } from "@auto-clip/shared";

export type { AnalyticsEvent } from "./types.js";

const HEADER =
  "content_id,job_id,recorded_at,audit_status,impressions,plays,completion_rate,likes,comments,shares,favorites,follower_delta,reject_reason,days_since_last_publish";

function ensureCsv(path: string): void {
  mkdirSync(dirname(path), { recursive: true });
  if (!existsSync(path)) {
    writeFileSync(path, HEADER + "\n", "utf8");
  }
}

function escapeCsv(v: string | number | undefined | null): string {
  if (v === undefined || v === null) return "";
  const s = String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function recordEvent(csvPath: string, event: AnalyticsEvent): void {
  ensureCsv(csvPath);
  const row = [
    event.content_id,
    event.job_id ?? "",
    event.recorded_at || nowIso(),
    event.audit_status,
    event.impressions ?? "",
    event.plays ?? "",
    event.completion_rate ?? "",
    event.likes ?? "",
    event.comments ?? "",
    event.shares ?? "",
    event.favorites ?? "",
    event.follower_delta ?? "",
    event.reject_reason ?? "",
    event.days_since_last_publish ?? "",
  ]
    .map(escapeCsv)
    .join(",");
  appendFileSync(csvPath, row + "\n", "utf8");
}

export function readEvents(csvPath: string): AnalyticsEvent[] {
  if (!existsSync(csvPath)) return [];
  const lines = readFileSync(csvPath, "utf8").trim().split("\n").slice(1);
  return lines.filter(Boolean).map((line) => {
    const cols = line.split(",");
    return {
      content_id: cols[0] ?? "",
      job_id: cols[1] || undefined,
      recorded_at: cols[2] ?? "",
      audit_status: (cols[3] as AnalyticsEvent["audit_status"]) || "unknown",
      impressions: cols[4] ? Number(cols[4]) : undefined,
      plays: cols[5] ? Number(cols[5]) : undefined,
      completion_rate: cols[6] ? Number(cols[6]) : undefined,
      likes: cols[7] ? Number(cols[7]) : undefined,
      comments: cols[8] ? Number(cols[8]) : undefined,
      shares: cols[9] ? Number(cols[9]) : undefined,
      favorites: cols[10] ? Number(cols[10]) : undefined,
      follower_delta: cols[11] ? Number(cols[11]) : undefined,
      reject_reason: cols[12] || undefined,
      days_since_last_publish: cols[13] ? Number(cols[13]) : undefined,
    };
  });
}

export interface GrowthSummary {
  rows: number;
  total_impressions: number;
  total_plays: number;
  total_follower_delta: number;
  copyright_rejects: number;
  low_quality_rejects: number;
  max_days_since_last_publish: number;
  fuse_copyright: boolean;
  fuse_low_quality: boolean;
  stale_account_warning: boolean;
}

/** Growth-focused summary + simple circuit breakers (no monetization). */
export function summarizeGrowth(
  events: AnalyticsEvent[],
  opts?: { copyright_reject_threshold?: number; low_quality_threshold?: number },
): GrowthSummary {
  const copyrightTh = opts?.copyright_reject_threshold ?? 2;
  const lowTh = opts?.low_quality_threshold ?? 3;

  let total_impressions = 0;
  let total_plays = 0;
  let total_follower_delta = 0;
  let copyright_rejects = 0;
  let low_quality_rejects = 0;
  let max_days_since_last_publish = 0;

  for (const e of events) {
    total_impressions += e.impressions ?? 0;
    total_plays += e.plays ?? 0;
    total_follower_delta += e.follower_delta ?? 0;
    const reason = (e.reject_reason ?? "").toLowerCase();
    if (e.audit_status === "rejected" && /copyright|版权/.test(reason)) {
      copyright_rejects += 1;
    }
    if (e.audit_status === "rejected" && /low.?quality|低质/.test(reason)) {
      low_quality_rejects += 1;
    }
    max_days_since_last_publish = Math.max(
      max_days_since_last_publish,
      e.days_since_last_publish ?? 0,
    );
  }

  return {
    rows: events.length,
    total_impressions,
    total_plays,
    total_follower_delta,
    copyright_rejects,
    low_quality_rejects,
    max_days_since_last_publish,
    fuse_copyright: copyright_rejects >= copyrightTh,
    fuse_low_quality: low_quality_rejects >= lowTh,
    // Protocol risk: ~6 months idle
    stale_account_warning: max_days_since_last_publish >= 150,
  };
}

/** Map analytics into IdeaEngine feedback weights (placeholder). */
export function toIdeaFeedback(events: AnalyticsEvent[]): IdeaFeedbackLike[] {
  const byJob = new Map<string, AnalyticsEvent[]>();
  for (const e of events) {
    const key = e.job_id ?? e.content_id;
    const list = byJob.get(key) ?? [];
    list.push(e);
    byJob.set(key, list);
  }
  return [...byJob.entries()].map(([template_id, list]) => {
    const impressions = list.reduce((a, e) => a + (e.impressions ?? 0), 0);
    const likes = list.reduce((a, e) => a + (e.likes ?? 0), 0);
    const plays = list.reduce((a, e) => a + (e.plays ?? 0), 0) || 1;
    return {
      template_id,
      impressions,
      engagement_rate: likes / plays,
      follower_delta: list.reduce((a, e) => a + (e.follower_delta ?? 0), 0),
      copyright_rejects: list.filter(
        (e) =>
          e.audit_status === "rejected" &&
          /copyright|版权/i.test(e.reject_reason ?? ""),
      ).length,
    };
  });
}

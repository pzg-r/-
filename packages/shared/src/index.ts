/** Shared domain types for auto-clip MVP pipeline. */

export type RightsRisk = "low" | "mid" | "high";
export type AssetChannel = "own" | "overseas" | "ai";
export type JobStatus =
  | "idea"
  | "script"
  | "rendering"
  | "qc_failed"
  | "draft_ready"
  | "approved"
  | "packed"
  | "published_manual"
  | "rejected"
  | "failed";

export type AuditStatus = "pending" | "approved" | "rejected" | "unknown";

export interface AssetProvenance {
  channel: AssetChannel;
  source_url?: string;
  license_asserted?: string;
  asserted_by?: string;
  owner?: string;
  rights_note?: string;
  model?: string;
  prompt_summary?: string;
  ai_generated?: boolean;
  acquired_at?: string;
  region?: string;
}

export interface Asset {
  id: string;
  path: string;
  channel: AssetChannel;
  tags: string[];
  duration_sec?: number;
  provenance: AssetProvenance;
}

export interface Idea {
  id: string;
  hook: string;
  niche: string;
  rhythm_template_id: string;
  suggested_asset_ids: string[];
  rights_risk: RightsRisk;
  contains_overseas: boolean;
  contains_ai: boolean;
  priority: number;
  requires_human_review: boolean;
  rationale: string;
  created_at: string;
}

export interface Beat {
  t: number;
  label: string;
}

export interface Shot {
  asset_id: string;
  in_sec: number;
  out_sec: number;
  speed?: number;
  overlay_text?: string;
  transition?: "cut" | "fade";
}

export interface Script {
  id: string;
  idea_id: string;
  duration_sec: number;
  shots: Shot[];
  beats: Beat[];
  source_title: string;
  source_summary: string;
  ai_disclosure: string | null;
  asset_refs: Array<{ asset_id: string; provenance: AssetProvenance }>;
  created_at: string;
}

export interface QcReport {
  passed: boolean;
  checks: Array<{ name: string; ok: boolean; detail: string }>;
}

export interface RenderOutput {
  job_id: string;
  video_path: string;
  cover_path: string;
  asset_manifest_path: string;
  checksum: string;
  qc: QcReport;
  duration_sec: number;
  width: number;
  height: number;
}

export interface PublishPack {
  job_id: string;
  pack_dir: string;
  files: string[];
}

export interface ComplianceChecklist {
  rights_reviewed: boolean;
  ai_labeled: boolean;
  no_third_party_watermark: boolean;
  no_illegal_traffic: boolean;
  not_low_quality_bulk: boolean;
}

export interface AnalyticsEvent {
  content_id: string;
  job_id?: string;
  recorded_at: string;
  audit_status: AuditStatus;
  impressions?: number;
  plays?: number;
  completion_rate?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  favorites?: number;
  follower_delta?: number;
  reject_reason?: string;
  days_since_last_publish?: number;
}

export interface PipelineJob {
  id: string;
  status: JobStatus;
  idea?: Idea;
  script?: Script;
  render?: RenderOutput;
  pack?: PublishPack;
  compliance?: ComplianceChecklist;
  created_at: string;
  updated_at: string;
  error?: string;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function slugId(prefix: string): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${ts}_${rand}`;
}

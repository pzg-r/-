import type {
  ComplianceChecklist,
  PublishPack,
  RenderOutput,
  Script,
} from "@auto-clip/shared";

export interface PublishPrepareInput {
  job_id: string;
  script: Script;
  render: RenderOutput;
  compliance: ComplianceChecklist;
  pack_root: string;
}

export interface PublishResult {
  mode: "manual" | "api";
  pack?: PublishPack;
  content_id?: string;
  file_id?: string;
  status: "packed" | "submitted" | "rejected" | "disabled";
  message: string;
}

export interface PublisherAdapter {
  readonly id: string;
  readonly mode: "manual" | "api";
  prepare(input: PublishPrepareInput): Promise<PublishResult> | PublishResult;
  publish(input: PublishPrepareInput): Promise<PublishResult> | PublishResult;
  getStatus(ref: { content_id?: string; job_id: string }): Promise<{
    status: string;
    detail: string;
  }>;
}

export function assertCompliance(c: ComplianceChecklist): void {
  const missing = (
    Object.entries(c) as Array<[keyof ComplianceChecklist, boolean]>
  )
    .filter(([, v]) => !v)
    .map(([k]) => k);
  if (missing.length) {
    throw new Error(`compliance checklist incomplete: ${missing.join(", ")}`);
  }
}

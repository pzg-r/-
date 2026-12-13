import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type PublishMode = "manual" | "api";
export type CadencePhase = "R0" | "R1" | "R2" | "R3";

export interface CadencePhaseConfig {
  description: string;
  min_interval_hours: number;
  max_per_day: number;
  max_per_week: number;
  require_prev_audit_settled: boolean;
}

export interface PublishCadence {
  phase: CadencePhase;
  manual_publish_only: boolean;
  pause_on_copyright_reject: boolean;
  phases: Record<CadencePhase, CadencePhaseConfig>;
}

const __dirname = dirname(fileURLToPath(import.meta.url));

/** Resolve monorepo root (…/packages/config/src → repo root). */
export function repoRoot(fromEnv = process.env.AUTO_CLIP_ROOT): string {
  if (fromEnv) return resolve(fromEnv);
  return resolve(__dirname, "../../..");
}

export function loadEnvFile(root = repoRoot()): void {
  const envPath = join(root, ".env");
  if (!existsSync(envPath)) return;
  const text = readFileSync(envPath, "utf8");
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

/** Minimal YAML subset for publish_cadence.yaml (no external dep). */
export function parseSimpleYaml(text: string): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  const stack: Array<{ indent: number; obj: Record<string, unknown> }> = [
    { indent: -1, obj: root },
  ];

  for (const raw of text.split("\n")) {
    if (!raw.trim() || raw.trim().startsWith("#")) continue;
    const indent = raw.match(/^\s*/)?.[0].length ?? 0;
    const line = raw.trim();
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const key = line.slice(0, colon).trim();
    let value: unknown = line.slice(colon + 1).trim();

    while (stack.length > 1 && indent <= stack[stack.length - 1]!.indent) {
      stack.pop();
    }
    const parent = stack[stack.length - 1]!.obj;

    if (value === "") {
      const child: Record<string, unknown> = {};
      parent[key] = child;
      stack.push({ indent, obj: child });
      continue;
    }

    if (value === "true") value = true;
    else if (value === "false") value = false;
    else if (/^-?\d+(\.\d+)?$/.test(String(value))) value = Number(value);
    else if (
      (String(value).startsWith('"') && String(value).endsWith('"')) ||
      (String(value).startsWith("'") && String(value).endsWith("'"))
    ) {
      value = String(value).slice(1, -1);
    }
    parent[key] = value;
  }
  return root;
}

export function loadPublishCadence(root = repoRoot()): PublishCadence {
  const path = join(root, "config/publish_cadence.yaml");
  const raw = parseSimpleYaml(readFileSync(path, "utf8"));
  return raw as unknown as PublishCadence;
}

export function getPublishMode(): PublishMode {
  const mode = (process.env.ALIPAY_PUBLISH_MODE ?? "manual").toLowerCase();
  if (mode === "api") return "api";
  return "manual";
}

export function paths(root = repoRoot()) {
  return {
    root,
    assetsFixtures: join(root, "assets/fixtures"),
    assetsStore: join(root, "assets/store"),
    jobs: join(root, "jobs/data"),
    publishPack: join(root, "publish-pack"),
    analyticsCsv: join(root, "jobs/data/analytics.csv"),
    checklist: join(root, "jobs/data/reactivation_checklist.json"),
  };
}

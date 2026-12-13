import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import type { Asset, RenderOutput, Script } from "@auto-clip/shared";
import { runQc } from "./qc.js";

export interface RenderInput {
  job_id: string;
  script: Script;
  assets: Asset[];
  out_dir: string;
  width?: number;
  height?: number;
}

function ffmpegAvailable(): boolean {
  const r = spawnSync("ffmpeg", ["-version"], { encoding: "utf8" });
  return r.status === 0;
}

function runFfmpeg(args: string[]): void {
  const r = spawnSync("ffmpeg", ["-y", ...args], {
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024,
  });
  if (r.status !== 0) {
    throw new Error(`ffmpeg failed: ${r.stderr || r.stdout || "unknown"}`);
  }
}

function checksum(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

/**
 * Minimal FFmpeg mix-cut: trim + concat selected clips, drawtext overlays, cover frame.
 */
export function renderMixcut(input: RenderInput): RenderOutput {
  if (!ffmpegAvailable()) {
    throw new Error("ffmpeg not found on PATH");
  }

  const width = input.width ?? 720;
  const height = input.height ?? 1280;
  mkdirSync(input.out_dir, { recursive: true });

  const byId = new Map(input.assets.map((a) => [a.id, a]));
  const segments: string[] = [];
  const logs: string[] = [];

  input.script.shots.forEach((shot, i) => {
    const asset = byId.get(shot.asset_id);
    if (!asset) throw new Error(`missing asset ${shot.asset_id}`);
    const seg = join(input.out_dir, `seg_${i}.mp4`);
    const dur = Math.max(0.5, shot.out_sec - shot.in_sec);
    const speed = shot.speed && shot.speed > 0 ? shot.speed : 1;
    const vfParts = [
      `scale=${width}:${height}:force_original_aspect_ratio=decrease`,
      `pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2`,
      `setsar=1`,
      `fps=30`,
    ];
    if (shot.overlay_text) {
      const escaped = shot.overlay_text
        .replace(/\\/g, "\\\\")
        .replace(/:/g, "\\:")
        .replace(/'/g, "");
      vfParts.push(
        `drawtext=text='${escaped}':fontcolor=white:fontsize=36:x=(w-text_w)/2:y=h-120:box=1:boxcolor=black@0.45:boxborderw=8`,
      );
    }
    if (speed !== 1) {
      vfParts.push(`setpts=PTS/${speed}`);
    }

    runFfmpeg([
      "-ss",
      String(shot.in_sec),
      "-i",
      asset.path,
      "-t",
      String(dur / speed),
      "-vf",
      vfParts.join(","),
      "-an",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      seg,
    ]);
    segments.push(seg);
    logs.push(`seg_${i}: ${asset.id} ${dur}s`);
  });

  const listFile = join(input.out_dir, "concat.txt");
  writeFileSync(
    listFile,
    segments.map((s) => `file '${s.replace(/'/g, "'\\''")}'`).join("\n") + "\n",
    "utf8",
  );

  const video_path = join(input.out_dir, "video.mp4");
  runFfmpeg([
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    listFile,
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    video_path,
  ]);

  const cover_path = join(input.out_dir, "cover.jpg");
  runFfmpeg([
    "-i",
    video_path,
    "-ss",
    "0.3",
    "-vframes",
    "1",
    "-q:v",
    "2",
    cover_path,
  ]);

  const manifest = {
    job_id: input.job_id,
    script_id: input.script.id,
    idea_id: input.script.idea_id,
    shots: input.script.shots,
    asset_refs: input.script.asset_refs,
    render_log: logs,
    created_at: new Date().toISOString(),
  };
  const asset_manifest_path = join(input.out_dir, "asset_manifest.json");
  writeFileSync(asset_manifest_path, JSON.stringify(manifest, null, 2) + "\n", "utf8");

  const duration_sec = input.script.shots.reduce(
    (acc, s) => acc + (s.out_sec - s.in_sec) / (s.speed || 1),
    0,
  );

  const qc = runQc({
    video_path,
    cover_path,
    script: input.script,
    width,
    height,
    duration_sec,
  });

  return {
    job_id: input.job_id,
    video_path,
    cover_path,
    asset_manifest_path,
    checksum: checksum(video_path),
    qc,
    duration_sec,
    width,
    height,
  };
}

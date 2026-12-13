#!/usr/bin/env node
/**
 * Generate short synthetic MP4 fixtures for local demo (no copyrighted media).
 */
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "assets/fixtures");
mkdirSync(outDir, { recursive: true });

function gen(name, color, label) {
  const out = join(outDir, name);
  const r = spawnSync(
    "ffmpeg",
    [
      "-y",
      "-f",
      "lavfi",
      "-i",
      `color=c=${color}:s=720x1280:d=6`,
      "-vf",
      `drawtext=text='${label}':fontcolor=white:fontsize=48:x=(w-text_w)/2:y=(h-text_h)/2`,
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-t",
      "6",
      out,
    ],
    { encoding: "utf8" },
  );
  if (r.status !== 0) {
    console.error(r.stderr);
    process.exit(1);
  }
  console.log("wrote", out);
}

gen("own_clip.mp4", "0x1a5f4a", "OWN");
gen("overseas_clip.mp4", "0x1a3a5f", "OVERSEAS");
gen("ai_clip.mp4", "0x5f1a4a", "AI");
console.log("fixtures ready");

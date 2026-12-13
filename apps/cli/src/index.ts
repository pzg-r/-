#!/usr/bin/env node
/**
 * auto-clip CLI — pure pipeline control (no Web).
 *
 * Usage:
 *   npm run cli -- <command> [options]
 *   npm run demo
 */
import {
  cmdAccountInit,
  cmdAccountMark,
  cmdAccountShow,
  cmdAnalyticsRecord,
  cmdAnalyticsSummary,
  cmdApprove,
  cmdDemo,
  cmdIdeas,
  cmdPack,
  cmdRender,
  cmdScript,
  cmdSeed,
  cmdStatus,
} from "./pipeline.js";
import type { ChecklistItemId } from "@auto-clip/account-reactivation";

function arg(flag: string, argv: string[]): string | undefined {
  const i = argv.indexOf(flag);
  if (i >= 0 && argv[i + 1] && !argv[i + 1]!.startsWith("-")) return argv[i + 1];
  const eq = argv.find((a) => a.startsWith(`${flag}=`));
  return eq ? eq.slice(flag.length + 1) : undefined;
}

function has(flag: string, argv: string[]): boolean {
  return argv.includes(flag);
}

function printHelp(): void {
  console.log(`auto-clip — 混剪获流 MVP CLI

Commands:
  demo                         一键假素材跑通 → publish-pack
  seed                         从 assets/fixtures 入库
  ideas [--niche x] [--limit n]
  script --job <id>
  render --job <id>
  approve --job <id>           合规清单全勾（演示用 --yes）
  pack --job <id>              导出 publish-pack（manual）
  status [--job <id>]

  account checklist            打印冷启动自检清单
  account init --operator <名>
  account mark --id <item> --pass|--fail [--note ...]

  analytics record --content-id <id> [--job <id>] --audit approved|rejected|pending
                   [--impressions n] [--plays n] [--likes n] [--followers-delta n]
                   [--reject-reason ...] [--days-since-last n]
  analytics summary            涨粉汇总 + 熔断信号

Env:
  ALIPAY_PUBLISH_MODE=manual   (default; api shell refuses without real keys)
`);
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const cmd = argv[0];

  if (!cmd || cmd === "-h" || cmd === "--help" || cmd === "help") {
    printHelp();
    return;
  }

  try {
    switch (cmd) {
      case "demo": {
        const r = await cmdDemo();
        console.log(JSON.stringify(r, null, 2));
        console.log("\nOK — 打开 pack_dir 中的 UPLOAD_STEPS.md 按步骤上传。");
        break;
      }
      case "seed": {
        console.log(JSON.stringify(cmdSeed(), null, 2));
        break;
      }
      case "ideas": {
        const job = cmdIdeas({
          niche: arg("--niche", argv),
          limit: arg("--limit", argv) ? Number(arg("--limit", argv)) : 3,
        });
        console.log(JSON.stringify({ job_id: job.id, idea: job.idea }, null, 2));
        break;
      }
      case "script": {
        const id = arg("--job", argv);
        if (!id) throw new Error("--job required");
        console.log(JSON.stringify(cmdScript(id).script, null, 2));
        break;
      }
      case "render": {
        const id = arg("--job", argv);
        if (!id) throw new Error("--job required");
        const job = cmdRender(id);
        console.log(
          JSON.stringify(
            {
              job_id: job.id,
              status: job.status,
              qc: job.render?.qc,
              video: job.render?.video_path,
            },
            null,
            2,
          ),
        );
        break;
      }
      case "approve": {
        const id = arg("--job", argv);
        if (!id) throw new Error("--job required");
        if (!has("--yes", argv)) {
          throw new Error("pass --yes to confirm compliance checklist for MVP");
        }
        const job = cmdApprove(id, {
          rights_reviewed: true,
          ai_labeled: true,
          no_third_party_watermark: true,
          no_illegal_traffic: true,
          not_low_quality_bulk: true,
        });
        console.log(JSON.stringify({ job_id: job.id, status: job.status }, null, 2));
        break;
      }
      case "pack": {
        const id = arg("--job", argv);
        if (!id) throw new Error("--job required");
        const job = await cmdPack(id);
        console.log(
          JSON.stringify({ job_id: job.id, pack: job.pack, status: job.status }, null, 2),
        );
        break;
      }
      case "status": {
        console.log(JSON.stringify(cmdStatus(arg("--job", argv)), null, 2));
        break;
      }
      case "account": {
        const sub = argv[1];
        if (sub === "checklist" || sub === "show") {
          console.log(cmdAccountShow());
        } else if (sub === "init") {
          const operator = arg("--operator", argv) ?? "operator";
          console.log(cmdAccountInit(operator));
        } else if (sub === "mark") {
          const id = arg("--id", argv) as ChecklistItemId | undefined;
          if (!id) throw new Error("--id required");
          const pass = has("--pass", argv)
            ? true
            : has("--fail", argv)
              ? false
              : null;
          if (pass === null) throw new Error("--pass or --fail required");
          console.log(cmdAccountMark(id, pass, arg("--note", argv)));
        } else {
          throw new Error("account subcommands: checklist | init | mark");
        }
        break;
      }
      case "analytics": {
        const sub = argv[1];
        if (sub === "summary") {
          console.log(JSON.stringify(cmdAnalyticsSummary(), null, 2));
        } else if (sub === "record") {
          const content_id = arg("--content-id", argv);
          const audit = arg("--audit", argv) as
            | "pending"
            | "approved"
            | "rejected"
            | "unknown"
            | undefined;
          if (!content_id || !audit) {
            throw new Error("--content-id and --audit required");
          }
          cmdAnalyticsRecord({
            content_id,
            job_id: arg("--job", argv),
            audit_status: audit,
            impressions: num(arg("--impressions", argv)),
            plays: num(arg("--plays", argv)),
            likes: num(arg("--likes", argv)),
            follower_delta: num(arg("--followers-delta", argv)),
            reject_reason: arg("--reject-reason", argv),
            days_since_last_publish: num(arg("--days-since-last", argv)),
          });
          console.log("recorded");
        } else {
          throw new Error("analytics subcommands: record | summary");
        }
        break;
      }
      default:
        throw new Error(`unknown command: ${cmd}`);
    }
  } catch (err) {
    console.error(`Error: ${(err as Error).message}`);
    process.exitCode = 1;
  }
}

function num(v: string | undefined): number | undefined {
  return v === undefined ? undefined : Number(v);
}

void main();

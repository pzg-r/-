import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  assertCompliance,
  type PublishPrepareInput,
  type PublishResult,
  type PublisherAdapter,
} from "@auto-clip/publishers-core";

const UPLOAD_STEPS = `# 生活号+ 手动上传步骤（UPLOAD_STEPS）

1. 打开商家平台或内容服务平台 → **生活号+ → 内容创作**。
2. 选择 **发视频**，上传本目录中的 \`video.mp4\`。
3. 上传封面 \`cover.jpg\`（若后台要求单独封面）。
4. 标题 / 摘要按 \`copy.json\` 的 \`source_title\` / \`source_summary\` 填写。
5. 若 \`copy.json\` 含 \`ai_disclosure\`，须在文案或画面中保留 **AI 显著标识**。
6. 提交审核；记录审核结果。
7. 用 CLI：\`npm run cli -- analytics record --job <job_id> ...\` 回写过审/曝光/粉丝数据。

> 本包由 \`alipay/manual\` 导出。当前 \`ALIPAY_PUBLISH_MODE=manual\`，不会调用 OpenAPI。
`;

function complianceMd(input: PublishPrepareInput): string {
  const c = input.compliance;
  return `# 合规清单（出包前）

| 项 | 状态 |
|---|---|
| 权利已审 | ${c.rights_reviewed ? "pass" : "FAIL"} |
| AI 显著标识 | ${c.ai_labeled ? "pass" : "FAIL"} |
| 无第三方水印 | ${c.no_third_party_watermark ? "pass" : "FAIL"} |
| 无违规导流 | ${c.no_illegal_traffic ? "pass" : "FAIL"} |
| 非批量低质 | ${c.not_low_quality_bulk ? "pass" : "FAIL"} |

job_id: \`${input.job_id}\`
`;
}

/** Default publisher: export publish-pack for human upload. */
export class AlipayManualPublisher implements PublisherAdapter {
  readonly id = "alipay/manual";
  readonly mode = "manual" as const;

  prepare(input: PublishPrepareInput): PublishResult {
    return this.publish(input);
  }

  publish(input: PublishPrepareInput): PublishResult {
    assertCompliance(input.compliance);

    const pack_dir = join(input.pack_root, input.job_id);
    mkdirSync(pack_dir, { recursive: true });

    const video_dest = join(pack_dir, "video.mp4");
    const cover_dest = join(pack_dir, "cover.jpg");
    const manifest_dest = join(pack_dir, "asset_manifest.json");

    copyFileSync(input.render.video_path, video_dest);
    copyFileSync(input.render.cover_path, cover_dest);
    copyFileSync(input.render.asset_manifest_path, manifest_dest);

    const copy = {
      source_title: input.script.source_title,
      source_summary: input.script.source_summary,
      ai_disclosure: input.script.ai_disclosure,
      // monetization deferred — no source_offers
    };
    writeFileSync(join(pack_dir, "copy.json"), JSON.stringify(copy, null, 2) + "\n");
    writeFileSync(join(pack_dir, "compliance_checklist.md"), complianceMd(input));
    writeFileSync(join(pack_dir, "UPLOAD_STEPS.md"), UPLOAD_STEPS);

    const files = [
      "video.mp4",
      "cover.jpg",
      "copy.json",
      "asset_manifest.json",
      "compliance_checklist.md",
      "UPLOAD_STEPS.md",
    ];

    return {
      mode: "manual",
      status: "packed",
      message: `publish-pack ready at ${pack_dir}`,
      pack: { job_id: input.job_id, pack_dir, files },
    };
  }

  async getStatus(ref: { content_id?: string; job_id: string }) {
    return {
      status: "manual_pending_human_upload",
      detail: `job ${ref.job_id}: upload via 生活号+后台 then record analytics via CLI`,
    };
  }
}

export const alipayManualPublisher = new AlipayManualPublisher();

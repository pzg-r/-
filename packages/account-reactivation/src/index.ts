import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { CadencePhase, PublishCadence } from "@auto-clip/config";
import { nowIso } from "@auto-clip/shared";

export type ChecklistItemId =
  | "account_login"
  | "profile_basics"
  | "create_video_entry"
  | "history_penalties"
  | "recommend_capability"
  | "homepage_config"
  | "open_platform_self_check"
  | "youku_binding";

export interface ChecklistItem {
  id: ChecklistItemId;
  label: string;
  pass: boolean | null;
  note?: string;
  evidence_path?: string;
}

export interface ReactivationChecklist {
  date: string;
  operator: string;
  items: ChecklistItem[];
  all_pass: boolean;
  phase: CadencePhase;
  manual_publish_only: boolean;
}

export const DEFAULT_ITEMS: Array<{ id: ChecklistItemId; label: string }> = [
  { id: "account_login", label: "账号可登录 / 未终止" },
  { id: "profile_basics", label: "头像、昵称、简介、行业类目与混剪题材一致" },
  { id: "create_video_entry", label: "「发视频」入口可用" },
  { id: "history_penalties", label: "无未处理投诉/限权；记录历史处罚" },
  { id: "recommend_capability", label: "可推荐能力基线已记录" },
  { id: "homepage_config", label: "主页可展示；本阶段不配带货组件" },
  {
    id: "open_platform_self_check",
    label: "开放平台自查（定稿不依赖；有应用仅登记）",
  },
  { id: "youku_binding", label: "优酷绑定（无密钥阶段可跳过/记 skip）" },
];

export function createEmptyChecklist(
  operator: string,
  cadence: PublishCadence,
): ReactivationChecklist {
  return {
    date: nowIso(),
    operator,
    phase: cadence.phase,
    manual_publish_only: cadence.manual_publish_only,
    items: DEFAULT_ITEMS.map((i) => ({
      id: i.id,
      label: i.label,
      pass: i.id === "youku_binding" ? true : null,
      note: i.id === "youku_binding" ? "skipped in manual-only MVP" : undefined,
    })),
    all_pass: false,
  };
}

export function loadChecklist(path: string): ReactivationChecklist | null {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8")) as ReactivationChecklist;
}

export function saveChecklist(path: string, data: ReactivationChecklist): void {
  mkdirSync(dirname(path), { recursive: true });
  data.all_pass = data.items.every((i) => i.pass === true);
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n", "utf8");
}

export function markItem(
  data: ReactivationChecklist,
  id: ChecklistItemId,
  pass: boolean,
  note?: string,
): ReactivationChecklist {
  const items = data.items.map((i) =>
    i.id === id ? { ...i, pass, note: note ?? i.note } : i,
  );
  const next = { ...data, items, date: nowIso() };
  next.all_pass = items.every((i) => i.pass === true);
  return next;
}

export function assertReadyForBatch(data: ReactivationChecklist | null): void {
  if (!data || !data.all_pass) {
    throw new Error(
      "冷启动自检未全绿：fail 项清零前不进入批量自动发布。运行: npm run cli -- account checklist",
    );
  }
}

export function printChecklistMarkdown(data: ReactivationChecklist): string {
  const rows = data.items
    .map((i) => {
      const st =
        i.pass === true ? "pass" : i.pass === false ? "FAIL" : "pending";
      return `| ${i.id} | ${i.label} | ${st} | ${i.note ?? ""} |`;
    })
    .join("\n");
  return `# 存量号冷启动自检清单

- date: ${data.date}
- operator: ${data.operator}
- phase: ${data.phase}
- manual_publish_only: ${data.manual_publish_only}
- all_pass: ${data.all_pass}

| id | 检查项 | 状态 | 备注 |
|---|---|---|---|
${rows}

## 节奏提醒

| 阶段 | 发布节奏 |
|---|---|
| R0 | 0 条对外；备 3–5 条库存 |
| R1 | 每 2–3 天 1 条 |
| R2 | 每周 3–5 条 |
| R3 | 日更 ≤1–2 |

禁止：首日连发十几条、同模板换皮、无标识 AI、未授权海外长段。
`;
}

import {
  type Asset,
  type Idea,
  type RightsRisk,
  nowIso,
  slugId,
} from "@auto-clip/shared";

export interface IdeaFeedback {
  template_id: string;
  impressions?: number;
  engagement_rate?: number;
  follower_delta?: number;
  copyright_rejects?: number;
}

export interface GenerateIdeasInput {
  niche?: string;
  assets: Asset[];
  feedback?: IdeaFeedback[];
  limit?: number;
}

const HOOK_POOL: Array<{ niche: string; hook: string; rhythm: string }> = [
  {
    niche: "lifestyle-montage",
    hook: "三秒切进高光：日常里被忽略的瞬间",
    rhythm: "fast_cut_15s",
  },
  {
    niche: "city-night",
    hook: "夜色快切：从路口到天桥的节奏",
    rhythm: "beat_sync_30s",
  },
  {
    niche: "travel-broll",
    hook: "异地碎片拼成一条路",
    rhythm: "soft_build_45s",
  },
];

function scoreAssetChannel(channel: Asset["channel"]): number {
  if (channel === "own") return 3;
  if (channel === "ai") return 2;
  return 1; // overseas — higher rights friction
}

function rightsRiskFor(assets: Asset[]): RightsRisk {
  const hasOverseas = assets.some((a) => a.channel === "overseas");
  const overseasWithoutLicense = assets.some(
    (a) => a.channel === "overseas" && !a.provenance.license_asserted,
  );
  if (overseasWithoutLicense) return "high";
  if (hasOverseas) return "mid";
  return "low";
}

function feedbackBoost(
  rhythm: string,
  feedback: IdeaFeedback[] | undefined,
): number {
  if (!feedback?.length) return 0;
  const hit = feedback.find((f) => f.template_id === rhythm);
  if (!hit) return 0;
  let score = 0;
  score += (hit.engagement_rate ?? 0) * 10;
  score += (hit.follower_delta ?? 0) * 2;
  score -= (hit.copyright_rejects ?? 0) * 20;
  return score;
}

/** Rule-based IdeaEngine: mix-cut topics + rights pre-score. */
export function generateIdeas(input: GenerateIdeasInput): Idea[] {
  const limit = input.limit ?? 3;
  const nicheFilter = input.niche?.toLowerCase();
  const pool = nicheFilter
    ? HOOK_POOL.filter((h) => h.niche.includes(nicheFilter))
    : HOOK_POOL;
  const candidates = pool.length ? pool : HOOK_POOL;

  const ideas: Idea[] = candidates.slice(0, limit).map((c, idx) => {
    const preferred = [...input.assets].sort(
      (a, b) => scoreAssetChannel(b.channel) - scoreAssetChannel(a.channel),
    );
    const pick = preferred.slice(0, Math.min(3, preferred.length));
    const risk = rightsRiskFor(pick);
    const contains_overseas = pick.some((a) => a.channel === "overseas");
    const contains_ai = pick.some((a) => a.channel === "ai");
    const boost = feedbackBoost(c.rhythm, input.feedback);
    const priority = 50 + boost + scoreAssetChannel(pick[0]?.channel ?? "own") * 5 - idx;

    return {
      id: slugId("idea"),
      hook: c.hook,
      niche: input.niche ?? c.niche,
      rhythm_template_id: c.rhythm,
      suggested_asset_ids: pick.map((a) => a.id),
      rights_risk: risk,
      contains_overseas,
      contains_ai,
      priority,
      requires_human_review: risk !== "low" || contains_overseas,
      rationale: `混剪选题「${c.hook}」；素材侧重 ${pick.map((a) => a.channel).join("/")}；版权预检=${risk}`,
      created_at: nowIso(),
    };
  });

  return ideas.sort((a, b) => b.priority - a.priority);
}

export function pickTopIdea(ideas: Idea[]): Idea | undefined {
  return ideas[0];
}

import {
  type Asset,
  type Idea,
  type Script,
  type Shot,
  nowIso,
  slugId,
} from "@auto-clip/shared";

export interface GenerateScriptInput {
  idea: Idea;
  assets: Asset[];
  max_duration_sec?: number;
}

const AI_DISCLOSURE =
  "本内容含人工智能生成视听素材，请注意辨别。AI-generated segments included.";

/** Mix-cut storyboard (not talking-head). No source_offers in MVP. */
export function generateScript(input: GenerateScriptInput): Script {
  const maxDur = input.max_duration_sec ?? 30;
  const byId = new Map(input.assets.map((a) => [a.id, a]));
  const selected = input.idea.suggested_asset_ids
    .map((id) => byId.get(id))
    .filter((a): a is Asset => Boolean(a));

  if (!selected.length) {
    throw new Error("ScriptGen: no assets resolved for idea");
  }

  const perShot = Math.max(2, Math.floor(maxDur / selected.length));
  const shots: Shot[] = [];
  let t = 0;

  for (let i = 0; i < selected.length; i++) {
    const asset = selected[i]!;
    const dur = Math.min(perShot, asset.duration_sec ?? perShot);
    const overlay =
      i === 0
        ? input.idea.hook.slice(0, 18)
        : i === selected.length - 1
          ? "关注不迷路"
          : undefined;

    shots.push({
      asset_id: asset.id,
      in_sec: 0,
      out_sec: dur,
      speed: 1,
      overlay_text: overlay,
      transition: i === 0 ? "cut" : "fade",
    });
    t += dur;
  }

  // Cap total duration
  let elapsed = 0;
  for (const shot of shots) {
    const len = shot.out_sec - shot.in_sec;
    if (elapsed + len > maxDur) {
      shot.out_sec = shot.in_sec + Math.max(1, maxDur - elapsed);
      elapsed = maxDur;
      break;
    }
    elapsed += len;
  }
  const trimmed = shots.filter((s) => s.out_sec > s.in_sec);

  const beats = trimmed.map((s, i) => ({
    t: trimmed.slice(0, i).reduce((acc, x) => acc + (x.out_sec - x.in_sec), 0),
    label: s.overlay_text ?? `shot_${i + 1}`,
  }));

  const containsAi =
    input.idea.contains_ai ||
    selected.some((a) => a.provenance.ai_generated || a.channel === "ai");

  return {
    id: slugId("script"),
    idea_id: input.idea.id,
    duration_sec: elapsed,
    shots: trimmed,
    beats,
    source_title: `【混剪】${input.idea.hook}`.slice(0, 40),
    source_summary: `${input.idea.rationale} 节奏模板 ${input.idea.rhythm_template_id}。`.slice(
      0,
      200,
    ),
    ai_disclosure: containsAi ? AI_DISCLOSURE : null,
    asset_refs: selected.map((a) => ({
      asset_id: a.id,
      provenance: a.provenance,
    })),
    created_at: nowIso(),
  };
}

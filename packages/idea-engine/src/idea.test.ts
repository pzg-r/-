import { test } from "node:test";
import assert from "node:assert/strict";
import { generateIdeas } from "./index.js";
import type { Asset } from "@auto-clip/shared";

const assets: Asset[] = [
  {
    id: "a1",
    path: "/tmp/a.mp4",
    channel: "own",
    tags: [],
    provenance: { channel: "own", owner: "t" },
  },
  {
    id: "a2",
    path: "/tmp/b.mp4",
    channel: "ai",
    tags: [],
    provenance: {
      channel: "ai",
      model: "x",
      prompt_summary: "y",
      ai_generated: true,
    },
  },
];

test("generateIdeas prefers own and scores rights", () => {
  const ideas = generateIdeas({ assets, limit: 2 });
  assert.ok(ideas.length >= 1);
  assert.equal(ideas[0]!.suggested_asset_ids[0], "a1");
  assert.ok(["low", "mid", "high"].includes(ideas[0]!.rights_risk));
});

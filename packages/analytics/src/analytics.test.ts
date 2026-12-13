import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { recordEvent, readEvents, summarizeGrowth } from "./index.js";

test("csv record + copyright fuse", () => {
  const dir = mkdtempSync(join(tmpdir(), "ac-analytics-"));
  const csv = join(dir, "a.csv");
  recordEvent(csv, {
    content_id: "c1",
    recorded_at: new Date().toISOString(),
    audit_status: "rejected",
    reject_reason: "copyright",
    follower_delta: 0,
  });
  recordEvent(csv, {
    content_id: "c2",
    recorded_at: new Date().toISOString(),
    audit_status: "rejected",
    reject_reason: "版权侵权",
    follower_delta: -1,
  });
  const events = readEvents(csv);
  assert.equal(events.length, 2);
  const s = summarizeGrowth(events, { copyright_reject_threshold: 2 });
  assert.equal(s.fuse_copyright, true);
});

test("header only file loads empty-ish", () => {
  const dir = mkdtempSync(join(tmpdir(), "ac-analytics-"));
  const csv = join(dir, "b.csv");
  writeFileSync(csv, "content_id\n");
  // malformed still shouldn't throw on summarize of []
  assert.deepEqual(summarizeGrowth([]).rows, 0);
});

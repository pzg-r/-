import { test } from "node:test";
import assert from "node:assert/strict";
import { AlipayApiPublisher, tryLoadAlipayApiPublisher } from "./api.js";

test("api publisher refuses without credentials", () => {
  const pub = new AlipayApiPublisher({});
  assert.equal(pub.hasCredentials(), false);
  const r = pub.publish({
    job_id: "j",
    script: {} as never,
    render: {} as never,
    compliance: {
      rights_reviewed: true,
      ai_labeled: true,
      no_third_party_watermark: true,
      no_illegal_traffic: true,
      not_low_quality_bulk: true,
    },
    pack_root: "/tmp",
  });
  assert.equal(r.status, "disabled");
  assert.match(r.message, /no app_id|Do not invent/i);
});

test("tryLoad returns null when mode is manual", () => {
  assert.equal(tryLoadAlipayApiPublisher({ ALIPAY_PUBLISH_MODE: "manual" }), null);
});

export { AlipayManualPublisher, alipayManualPublisher } from "./manual.js";
export {
  AlipayApiPublisher,
  tryLoadAlipayApiPublisher,
} from "./api.js";
export type { AlipayApiCredentials } from "./api.js";

import { getPublishMode } from "@auto-clip/config";
import type { PublisherAdapter } from "@auto-clip/publishers-core";
import { alipayManualPublisher } from "./manual.js";
import { tryLoadAlipayApiPublisher } from "./api.js";

/**
 * Resolve publisher: manual always available; api only when mode=api
 * (and still disabled without real credentials).
 */
export function resolveAlipayPublisher(
  env: NodeJS.ProcessEnv = process.env,
): PublisherAdapter {
  const mode = (env.ALIPAY_PUBLISH_MODE ?? getPublishMode()).toLowerCase();
  if (mode === "api") {
    const api = tryLoadAlipayApiPublisher(env);
    if (api) return api;
  }
  return alipayManualPublisher;
}

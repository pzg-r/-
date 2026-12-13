import type {
  PublishPrepareInput,
  PublishResult,
  PublisherAdapter,
} from "@auto-clip/publishers-core";

export interface AlipayApiCredentials {
  app_id?: string;
  merchant_private_key?: string;
  alipay_public_key?: string;
  app_auth_token?: string;
}

/**
 * Pluggable alipay/api stub — disabled without real credentials.
 * Do NOT fabricate keys. When credentials are ready, implement:
 *   file.upload → standardcontent.publish → batchquery
 */
export class AlipayApiPublisher implements PublisherAdapter {
  readonly id = "alipay/api";
  readonly mode = "api" as const;

  constructor(private readonly creds: AlipayApiCredentials = {}) {}

  static fromEnv(env: NodeJS.ProcessEnv = process.env): AlipayApiPublisher {
    return new AlipayApiPublisher({
      app_id: env.ALIPAY_APP_ID,
      merchant_private_key: env.ALIPAY_MERCHANT_PRIVATE_KEY,
      alipay_public_key: env.ALIPAY_PUBLIC_KEY,
      app_auth_token: env.ALIPAY_APP_AUTH_TOKEN,
    });
  }

  hasCredentials(): boolean {
    return Boolean(
      this.creds.app_id &&
        this.creds.merchant_private_key &&
        this.creds.alipay_public_key,
    );
  }

  prepare(_input: PublishPrepareInput): PublishResult {
    return this.rejectMissingCreds();
  }

  publish(_input: PublishPrepareInput): PublishResult {
    return this.rejectMissingCreds();
  }

  async getStatus(ref: { content_id?: string; job_id: string }) {
    if (!this.hasCredentials()) {
      return {
        status: "disabled",
        detail: "alipay/api not loaded: missing credentials",
      };
    }
    // Placeholder for batchquery once wired
    return {
      status: "not_implemented",
      detail: `api plugin shell only; content_id=${ref.content_id ?? "n/a"} job=${ref.job_id}`,
    };
  }

  private rejectMissingCreds(): PublishResult {
    if (!this.hasCredentials()) {
      return {
        mode: "api",
        status: "disabled",
        message:
          "alipay/api refused: no app_id/private key. Keep ALIPAY_PUBLISH_MODE=manual. Do not invent secrets.",
      };
    }
    return {
      mode: "api",
      status: "disabled",
      message:
        "alipay/api credentials present but OpenAPI client not implemented yet (pluggable shell).",
    };
  }
}

/** Only construct when mode=api; still refuses without credentials. */
export function tryLoadAlipayApiPublisher(
  env: NodeJS.ProcessEnv = process.env,
): AlipayApiPublisher | null {
  if ((env.ALIPAY_PUBLISH_MODE ?? "manual").toLowerCase() !== "api") {
    return null;
  }
  const pub = AlipayApiPublisher.fromEnv(env);
  if (!pub.hasCredentials()) {
    // Explicit refuse — do not load a fake client
    return pub;
  }
  return pub;
}

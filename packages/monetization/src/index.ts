/**
 * Monetization — Deferred (not in MVP).
 * Future: source_offers, coupon redemption, GMV funnels.
 * Keep separate from Analytics growth events.
 */
export const MONETIZATION_STATUS = "deferred" as const;

export interface MonetizationModule {
  status: "deferred";
  message: string;
}

export function getMonetizationPlaceholder(): MonetizationModule {
  return {
    status: "deferred",
    message:
      "变现模块后置：不进 MVP。勿在 ScriptGen 输出 source_offers；涨粉指标与 GMV 分离。",
  };
}

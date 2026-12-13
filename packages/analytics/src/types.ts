export type { AnalyticsEvent } from "@auto-clip/shared";

export interface IdeaFeedbackLike {
  template_id: string;
  impressions?: number;
  engagement_rate?: number;
  follower_delta?: number;
  copyright_rejects?: number;
}

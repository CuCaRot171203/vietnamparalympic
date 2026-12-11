import { z } from "zod";

const count = z.number().int().min(0).max(100_000_000);
const seconds = z.number().min(0).max(86_400);
export const ANALYTICS_PERIOD_START = "2026-12-01";
export const ANALYTICS_PERIOD_END = "2026-12-11";
export const ANALYTICS_PERIOD_DAYS = 11;
const date = z.iso
  .date()
  .refine(
    (value) => value >= ANALYTICS_PERIOD_START && value <= ANALYTICS_PERIOD_END,
    "Ngày phải nằm trong kỳ 01/12/2026–11/12/2026."
  );
export const analyticsDaySchema = z
  .object({
    date,
    sessions: count,
    pageviews: count,
    engagementSeconds: seconds,
    bounceRate: z.number().min(0).max(100),
  })
  .strict();

export const websiteAnalyticsSchema = z
  .object({
    daily: z
      .array(analyticsDaySchema)
      .min(1)
      .max(ANALYTICS_PERIOD_DAYS)
      .refine(
        (rows) => new Set(rows.map((row) => row.date)).size === rows.length,
        "Mỗi ngày chỉ được xuất hiện một lần."
      ),
    sources: z.object({ organic: count, direct: count, social: count, referral: count }).strict(),
    devices: z.object({ mobile: count, desktop: count, tablet: count }).strict(),
    users: z.object({ new: count, returning: count }).strict(),
    pages: z
      .array(
        z
          .object({
            key: z.enum(["club-profiles", "home", "clubs", "sports", "news", "about"]),
            views: count,
            engagementSeconds: seconds,
          })
          .strict()
      )
      .length(6)
      .refine(
        (rows) => new Set(rows.map((row) => row.key)).size === 6,
        "Các nhóm trang không được trùng nhau."
      ),
  })
  .strict();

export type AnalyticsDay = z.infer<typeof analyticsDaySchema>;
export type WebsiteAnalytics = z.infer<typeof websiteAnalyticsSchema>;
export type WebsiteAnalyticsRecord = { data: WebsiteAnalytics; version: number; updatedAt: string };
export const saveWebsiteAnalyticsSchema = z
  .object({
    data: websiteAnalyticsSchema,
    version: z.number().int().min(1),
  })
  .strict();

// Reporting period requested for this demo: 1–11 December 2026.
export const DEFAULT_WEBSITE_ANALYTICS: WebsiteAnalytics = {
  daily: [
    [1, 20, 57, 74, 60],
    [2, 23, 65, 78, 58],
    [3, 26, 69, 80, 56],
    [4, 28, 77, 84, 55],
    [5, 31, 83, 87, 54],
    [6, 29, 79, 86, 57],
    [7, 34, 89, 90, 55],
    [8, 30, 85, 92, 54],
    [9, 36, 95, 94, 53],
    [10, 33, 91, 96, 52],
    [11, 40, 99, 98, 51],
  ].map(([day, sessions, pageviews, engagementSeconds, bounceRate]) => ({
    date: `2026-12-${String(day).padStart(2, "0")}`,
    sessions,
    pageviews,
    engagementSeconds,
    bounceRate,
  })),
  sources: { organic: 116, direct: 99, social: 82, referral: 33 },
  devices: { mobile: 225, desktop: 89, tablet: 16 },
  users: { new: 164, returning: 64 },
  pages: [
    { key: "club-profiles", views: 245, engagementSeconds: 135 },
    { key: "home", views: 198, engagementSeconds: 70 },
    { key: "clubs", views: 169, engagementSeconds: 100 },
    { key: "sports", views: 132, engagementSeconds: 88 },
    { key: "news", views: 99, engagementSeconds: 75 },
    { key: "about", views: 46, engagementSeconds: 50 },
  ],
};

// Chart/table values are the exact inputs, independent of daily totals.
export function getWebsiteAnalyticsBreakdowns(data: WebsiteAnalytics) {
  return {
    sources: Object.entries(data.sources).map(([key, value]) => ({ key, value })),
    sourceTotal: Object.values(data.sources).reduce((sum, value) => sum + value, 0),
    devices: Object.entries(data.devices).map(([key, value]) => ({ key, value })),
    deviceTotal: Object.values(data.devices).reduce((sum, value) => sum + value, 0),
    pages: data.pages.map((page) => ({ ...page })),
    pageTotal: data.pages.reduce((sum, page) => sum + page.views, 0),
  };
}

export function summarizeWebsiteAnalytics(data: WebsiteAnalytics) {
  const sessions = data.daily.reduce((sum, day) => sum + day.sessions, 0);
  return {
    users: data.users.new + data.users.returning,
    sessions,
    pageviews: data.daily.reduce((sum, day) => sum + day.pageviews, 0),
    engagementSeconds: data.daily.length
      ? data.daily.reduce((sum, day) => sum + day.engagementSeconds, 0) / data.daily.length
      : 0,
    bounceRate: data.daily.length
      ? data.daily.reduce((sum, day) => sum + day.bounceRate, 0) / data.daily.length
      : 0,
  };
}

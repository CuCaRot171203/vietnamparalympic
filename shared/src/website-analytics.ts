import { z } from "zod";

const count = z.number().int().min(0).max(100_000_000);
const seconds = z.number().min(0).max(86_400);
const date = z.iso.date();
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
      .max(366)
      .refine(
        (rows) => new Set(rows.map((row) => row.date)).size === rows.length,
        "Mỗi ngày chỉ được xuất hiện một lần."
      ),
    sources: z
      .object({ organic: count, direct: count, social: count, referral: count })
      .strict()
      .refine(
        (values) => Object.values(values).some((value) => value > 0),
        "Nhập ít nhất một nguồn truy cập."
      ),
    devices: z
      .object({ mobile: count, desktop: count, tablet: count })
      .strict()
      .refine(
        (values) => Object.values(values).some((value) => value > 0),
        "Nhập ít nhất một thiết bị."
      ),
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
      )
      .refine(
        (rows) => rows.some((row) => row.views > 0),
        "Nhập lượt xem cho ít nhất một nhóm trang."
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

// Reference dataset: 12–31 December 2026. This is deliberately simulated data.
export const DEFAULT_WEBSITE_ANALYTICS: WebsiteAnalytics = {
  daily: [
    [12, 20, 57, 74, 60],
    [13, 23, 65, 78, 58],
    [14, 26, 69, 80, 56],
    [15, 28, 77, 84, 55],
    [16, 31, 83, 87, 54],
    [17, 29, 79, 86, 57],
    [18, 34, 89, 90, 55],
    [19, 30, 85, 92, 54],
    [20, 36, 95, 94, 53],
    [21, 33, 91, 96, 52],
    [22, 40, 99, 98, 51],
    [23, 38, 97, 97, 52],
    [24, 42, 102, 101, 50],
    [25, 37, 95, 100, 51],
    [26, 43, 107, 104, 49],
    [27, 45, 112, 108, 50],
    [28, 47, 117, 111, 48],
    [29, 42, 109, 114, 49],
    [30, 48, 125, 116, 48],
    [31, 48, 137, 120, 48],
  ].map(([day, sessions, pageviews, engagementSeconds, bounceRate]) => ({
    date: `2026-12-${day}`,
    sessions,
    pageviews,
    engagementSeconds,
    bounceRate,
  })),
  sources: { organic: 252, direct: 216, social: 180, referral: 72 },
  devices: { mobile: 490, desktop: 194, tablet: 36 },
  users: { new: 356, returning: 139 },
  pages: [
    { key: "club-profiles", views: 520, engagementSeconds: 135 },
    { key: "home", views: 420, engagementSeconds: 70 },
    { key: "clubs", views: 360, engagementSeconds: 100 },
    { key: "sports", views: 280, engagementSeconds: 88 },
    { key: "news", views: 210, engagementSeconds: 75 },
    { key: "about", views: 100, engagementSeconds: 50 },
  ],
};

// Largest remainder allocation keeps chart breakdowns equal to the daily totals.
export function allocateAnalyticsTotal(total: number, weights: number[]): number[] {
  const sum = weights.reduce((value, weight) => value + weight, 0);
  if (!sum || !total) return weights.map(() => 0);
  const raw = weights.map((weight) => (total * weight) / sum);
  const result = raw.map(Math.floor);
  const remainder = total - result.reduce((value, part) => value + part, 0);
  const ranked = raw
    .map((value, index) => ({ index, fraction: value - result[index] }))
    .sort((a, b) => b.fraction - a.fraction);
  ranked.slice(0, remainder).forEach(({ index }) => result[index]++);
  return result;
}

export function summarizeWebsiteAnalytics(data: WebsiteAnalytics) {
  const sessions = data.daily.reduce((sum, day) => sum + day.sessions, 0);
  return {
    users: data.users.new + data.users.returning,
    sessions,
    pageviews: data.daily.reduce((sum, day) => sum + day.pageviews, 0),
    engagementSeconds: sessions
      ? data.daily.reduce((sum, day) => sum + day.sessions * day.engagementSeconds, 0) / sessions
      : 0,
    bounceRate: sessions
      ? data.daily.reduce((sum, day) => sum + day.sessions * day.bounceRate, 0) / sessions
      : 0,
  };
}

const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  DEFAULT_WEBSITE_ANALYTICS,
  websiteAnalyticsSchema,
  summarizeWebsiteAnalytics,
  getWebsiteAnalyticsBreakdowns,
} = require("../dist");

test("reference data is valid and totals are calculated from the daily rows", () => {
  const data = websiteAnalyticsSchema.parse(DEFAULT_WEBSITE_ANALYTICS);
  const summary = summarizeWebsiteAnalytics(data);
  assert.equal(data.daily.length, 11);
  assert.equal(data.daily[0].date, "2026-12-01");
  assert.equal(data.daily.at(-1).date, "2026-12-11");
  assert.equal(summary.users, 228);
  assert.equal(summary.sessions, 330);
  assert.equal(summary.pageviews, 889);
  const edited = structuredClone(data);
  edited.daily[0].sessions += 10;
  edited.daily[0].pageviews += 20;
  assert.equal(summarizeWebsiteAnalytics(edited).sessions, 340);
  assert.equal(summarizeWebsiteAnalytics(edited).pageviews, 909);
});

test("rejects duplicate/invalid dates and out-of-range metrics", () => {
  for (const change of [
    (data) => {
      data.daily[1].date = data.daily[0].date;
    },
    (data) => {
      data.daily[0].date = "2026-02-30";
    },
    (data) => {
      data.daily[0].sessions = 1.5;
    },
    (data) => {
      data.daily[0].bounceRate = 101;
    },
    (data) => {
      data.daily[0].pageviews = -1;
    },
    (data) => {
      data.daily[0].engagementSeconds = NaN;
    },
    (data) => {
      data.daily[0].date = "2026-12-12";
    },
    (data) => {
      data.daily[0].date = "2026-11-30";
    },
    (data) => {
      data.pages[1].key = data.pages[0].key;
    },
  ]) {
    const data = structuredClone(DEFAULT_WEBSITE_ANALYTICS);
    change(data);
    assert.equal(websiteAnalyticsSchema.safeParse(data).success, false);
  }
});

test("charts and content tables use exact edited inputs even when daily totals differ", () => {
  const data = structuredClone(DEFAULT_WEBSITE_ANALYTICS);
  data.sources.organic = 500;
  data.devices.mobile = 777;
  data.pages[0].views = 1234;
  data.pages[0].engagementSeconds = 90;
  let view = getWebsiteAnalyticsBreakdowns(data);
  assert.equal(view.sources.find((row) => row.key === "organic").value, 500);
  assert.equal(view.devices.find((row) => row.key === "mobile").value, 777);
  assert.equal(view.pages[0].views, 1234);
  assert.equal(view.pages[0].engagementSeconds, 90);
  assert.equal(
    view.pageTotal,
    data.pages.reduce((sum, page) => sum + page.views, 0)
  );
  data.daily[0].sessions = 99999;
  data.daily[0].pageviews = 88888;
  assert.deepEqual(getWebsiteAnalyticsBreakdowns(data), view);
});

test("overview averages are arithmetic means and are independent of session counts", () => {
  const data = structuredClone(DEFAULT_WEBSITE_ANALYTICS);
  data.daily = [
    { date: "2026-12-01", sessions: 1, pageviews: 2, engagementSeconds: 60, bounceRate: 20 },
    { date: "2026-12-02", sessions: 999, pageviews: 2000, engagementSeconds: 120, bounceRate: 40 },
  ];
  assert.equal(summarizeWebsiteAnalytics(data).engagementSeconds, 90);
  assert.equal(summarizeWebsiteAnalytics(data).bounceRate, 30);
  data.daily.forEach((day) => {
    day.sessions = 0;
  });
  assert.equal(summarizeWebsiteAnalytics(data).engagementSeconds, 90);
  assert.equal(summarizeWebsiteAnalytics(data).bounceRate, 30);
});

test("all-zero breakdowns are valid exact counts", () => {
  const data = structuredClone(DEFAULT_WEBSITE_ANALYTICS);
  data.sources = { organic: 0, direct: 0, social: 0, referral: 0 };
  data.devices = { mobile: 0, desktop: 0, tablet: 0 };
  data.pages.forEach((page) => (page.views = 0));
  assert(websiteAnalyticsSchema.safeParse(data).success);
  assert.equal(getWebsiteAnalyticsBreakdowns(data).pageTotal, 0);
});

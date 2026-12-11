const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULT_WEBSITE_ANALYTICS, websiteAnalyticsSchema, summarizeWebsiteAnalytics, allocateAnalyticsTotal } = require('../dist');

test('reference data is valid and totals are calculated from the daily rows', () => {
  const data = websiteAnalyticsSchema.parse(DEFAULT_WEBSITE_ANALYTICS);
  const summary = summarizeWebsiteAnalytics(data);
  assert.equal(data.daily.length, 20);
  assert.equal(summary.users, 495);
  assert.equal(summary.sessions, 720);
  assert.equal(summary.pageviews, 1890);
  const edited = structuredClone(data);
  edited.daily[0].sessions += 10;
  edited.daily[0].pageviews += 20;
  assert.equal(summarizeWebsiteAnalytics(edited).sessions, 730);
  assert.equal(summarizeWebsiteAnalytics(edited).pageviews, 1910);
});

test('rejects duplicate/invalid dates and out-of-range metrics', () => {
  for (const change of [
    data => { data.daily[1].date = data.daily[0].date; },
    data => { data.daily[0].date = '2026-02-30'; },
    data => { data.daily[0].sessions = 1.5; },
    data => { data.daily[0].bounceRate = 101; },
    data => { data.daily[0].pageviews = -1; },
    data => { data.daily[0].engagementSeconds = NaN; },
    data => { data.sources = { organic: 0, direct: 0, social: 0, referral: 0 }; },
    data => { data.pages[1].key = data.pages[0].key; },
  ]) {
    const data = structuredClone(DEFAULT_WEBSITE_ANALYTICS); change(data);
    assert.equal(websiteAnalyticsSchema.safeParse(data).success, false);
  }
});

test('allocations stay nonnegative and exactly match the edited daily total', () => {
  for (const total of [0, 1, 7, 720, 1890, 1910]) {
    const parts = allocateAnalyticsTotal(total, [520, 420, 360, 280, 210, 100]);
    assert.equal(parts.reduce((sum, value) => sum + value, 0), total);
    assert(parts.every(value => Number.isInteger(value) && value >= 0));
  }
  assert.deepEqual(allocateAnalyticsTotal(720, [252, 216, 180, 72]), [252, 216, 180, 72]);
});

test('weighted averages handle an empty traffic period without NaN', () => {
  const data = structuredClone(DEFAULT_WEBSITE_ANALYTICS);
  data.daily.forEach(day => { day.sessions = 0; });
  const summary = summarizeWebsiteAnalytics(data);
  assert.equal(summary.bounceRate, 0);
  assert.equal(summary.engagementSeconds, 0);
});

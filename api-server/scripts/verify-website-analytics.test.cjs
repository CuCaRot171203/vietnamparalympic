const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DEFAULT_WEBSITE_ANALYTICS } = require("@vietnam-parasports/shared");
const { verifyAnalytics } = require("./verify-website-analytics.cjs");

test("deployment verifier exercises real HTTP endpoints for every drawer tab", async () => {
  const initial = {
    id: "website",
    data: structuredClone(DEFAULT_WEBSITE_ANALYTICS),
    version: 1,
    updatedAt: new Date(),
  };
  let state = structuredClone(initial);
  let writes = 0;
  const table = {
    findUnique: async () => structuredClone(state),
    findUniqueOrThrow: async () => structuredClone(state),
    updateMany: async ({ where, data }) => {
      if (state.id !== where.id || state.version !== where.version) return { count: 0 };
      writes++;
      state = {
        ...state,
        data: structuredClone(data.data),
        version: state.version + data.version.increment,
        updatedAt: new Date(),
      };
      return { count: 1 };
    },
  };
  const tx = { websiteAnalyticsDemo: table, $queryRaw: async () => [{ id: "website" }] };
  const prisma = {
    ...tx,
    $transaction: async (work) => {
      const snapshot = structuredClone(state);
      try {
        return await work(tx);
      } catch (error) {
        state = snapshot;
        throw error;
      }
    },
  };
  await verifyAnalytics(prisma);
  assert.equal(writes, 3, "one save/reload per drawer tab");
  assert.deepEqual(state, initial, "verification must leave all saved data intact");
});

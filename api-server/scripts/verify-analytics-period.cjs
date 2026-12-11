const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { DEFAULT_WEBSITE_ANALYTICS, websiteAnalyticsSchema } = require("@vietnam-parasports/shared");

async function verifyAnalyticsPeriodSql(db) {
  const initial = fs.readFileSync(
    path.join(
      __dirname,
      "../prisma/migrations/20261211000000_website_analytics_demo/migration.sql"
    ),
    "utf8"
  );
  const correction = fs.readFileSync(
    path.join(
      __dirname,
      "../prisma/migrations/20261211010000_analytics_direct_values_period/migration.sql"
    ),
    "utf8"
  );
  // A temporary table shadows the production table within this connection only.
  await db.exec(
    'CREATE TEMP TABLE "WebsiteAnalyticsDemo" ("id" TEXT PRIMARY KEY, "data" JSONB NOT NULL, "version" INTEGER NOT NULL DEFAULT 1, "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP)'
  );
  await db.exec(initial);
  const read = async () =>
    (await db.query('SELECT * FROM "WebsiteAnalyticsDemo" WHERE "id" = \'website\'')).rows[0];
  const old = (await read()).data;
  await db.exec(correction);
  let record = await read();
  assert.deepEqual(record.data, DEFAULT_WEBSITE_ANALYTICS);
  assert.deepEqual(record.periodBackup, old);
  assert(websiteAnalyticsSchema.safeParse(record.data).success);
  await db.exec(correction);
  assert.deepEqual(await read(), record, "reapplying the correction must preserve later edits");

  const custom = structuredClone(old);
  custom.daily[0].sessions = 765;
  custom.daily.at(-1).pageviews = 4321;
  custom.sources.organic = 500;
  custom.devices.mobile = 777;
  custom.pages[0].views = 1234;
  await db.query(
    'UPDATE "WebsiteAnalyticsDemo" SET "data"=$1::jsonb, "periodBackup"=NULL WHERE "id"=\'website\'',
    [JSON.stringify(custom)]
  );
  await db.exec(correction);
  record = await read();
  assert.deepEqual(
    record.periodBackup,
    custom,
    "retain the entire old dataset, including days outside the new period"
  );
  assert.equal(record.data.daily[0].date, "2026-12-01");
  assert.equal(record.data.daily.at(-1).date, "2026-12-11");
  assert.equal(record.data.daily[0].sessions, 765);
  assert.deepEqual(record.data.sources, custom.sources);
  assert.deepEqual(record.data.devices, custom.devices);
  assert.deepEqual(record.data.pages, custom.pages);
  assert(websiteAnalyticsSchema.safeParse(record.data).success);

  const alreadyCorrect = structuredClone(DEFAULT_WEBSITE_ANALYTICS);
  alreadyCorrect.daily[0].sessions = 456;
  await db.query(
    'UPDATE "WebsiteAnalyticsDemo" SET "data"=$1::jsonb, "periodBackup"=NULL WHERE "id"=\'website\'',
    [JSON.stringify(alreadyCorrect)]
  );
  await db.exec(correction);
  assert.deepEqual((await read()).data, alreadyCorrect);
  console.log(
    "PASS: period SQL, correct dates, preserved custom inputs, complete backup and repeat-deploy safety."
  );
}

module.exports = { verifyAnalyticsPeriodSql };
if (require.main === module) {
  require("dotenv").config({ quiet: true });
  const { Client } = require("pg");
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 5000,
  });
  (async () => {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
    await client.connect();
    try {
      await client.query("BEGIN");
      await verifyAnalyticsPeriodSql({
        exec: (sql) => client.query(sql),
        query: (...args) => client.query(...args),
      });
    } finally {
      await client.query("ROLLBACK");
      await client.end();
    }
  })().catch((error) => {
    console.error("Period verification failed:", error.code || error.name);
    process.exitCode = 1;
  });
}

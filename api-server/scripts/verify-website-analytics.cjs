// Run against the deployed database. Every test write is rolled back.
const assert = require("node:assert/strict");
const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const { Pool } = require("pg");
const {
  WebsiteAnalyticsService,
} = require("../dist/src/modules/statistics/website-analytics.service");
const {
  WebsiteAnalyticsController,
} = require("../dist/src/modules/statistics/website-analytics.controller");
const { JwtAuthGuard } = require("../dist/src/modules/auth/jwt-auth.guard");
const { RolesGuard } = require("../dist/src/modules/auth/roles.guard");
const { CsrfGuard } = require("../dist/src/common/guards/csrf.guard");
const { TransformInterceptor } = require("../dist/src/common/interceptors/transform.interceptor");
const { NestFactory } = require("@nestjs/core");
const { Module, ValidationPipe } = require("@nestjs/common");
const { PassportModule } = require("@nestjs/passport");
const { JwtService } = require("@nestjs/jwt");
const { Strategy, ExtractJwt } = require("passport-jwt");
const passport = require("passport");
const { randomBytes } = require("node:crypto");
require("dotenv").config({ quiet: true });

async function verifyAnalytics(prisma) {
  const rollback = new Error("ANALYTICS_TEST_ROLLBACK");
  let original;
  {
    try {
      await prisma.$transaction(
        async (tx) => {
          // Prevent a concurrent editor from changing this record during verification.
          await tx.$queryRaw`SELECT "id" FROM "WebsiteAnalyticsDemo" WHERE "id" = 'website' FOR UPDATE`;
          const service = new WebsiteAnalyticsService({
            websiteAnalyticsDemo: tx.websiteAnalyticsDemo,
            $transaction: (work) => work(tx),
          });
          // An isolated loopback-only HTTP app exercises the real controller,
          // JWT/role guards, envelope and service without creating production users.
          const secret = randomBytes(32).toString("hex");
          const jwt = new JwtService({ secret });
          passport.use(
            "jwt",
            new Strategy(
              {
                jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
                secretOrKey: secret,
              },
              (payload, done) => done(null, payload)
            )
          );
          class VerificationModule {}
          Module({
            imports: [PassportModule.register({ defaultStrategy: "jwt" })],
            controllers: [WebsiteAnalyticsController],
            providers: [
              { provide: WebsiteAnalyticsService, useValue: service },
              JwtAuthGuard,
              RolesGuard,
            ],
          })(VerificationModule);
          const app = await NestFactory.create(VerificationModule, { logger: false });
          app.setGlobalPrefix("api/v1");
          app.useGlobalGuards(new CsrfGuard());
          app.useGlobalPipes(
            new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })
          );
          app.useGlobalInterceptors(new TransformInterceptor());
          await app.listen(0, "127.0.0.1");
          const url = `${await app.getUrl()}/api/v1/statistics/website-analytics-demo`;
          const token = jwt.sign({ role: "ADMIN" }, { expiresIn: "1m" });
          const request = async (method, body, bearer = token) => {
            const response = await fetch(url, {
              method,
              headers: {
                "Content-Type": "application/json",
                "X-Requested-With": "XMLHttpRequest",
                Connection: "close",
                ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
              },
              ...(body ? { body: JSON.stringify(body) } : {}),
              signal: AbortSignal.timeout(5000),
            });
            return { status: response.status, body: await response.json() };
          };
          try {
            assert.equal((await request("GET", null, "")).status, 401);
            assert.equal((await request("PUT", {}, "")).status, 401);
            assert.equal((await request("GET", null, jwt.sign({ role: "USER" }))).status, 403);
            assert.equal((await request("PUT", {}, jwt.sign({ role: "USER" }))).status, 403);
            original = await service.read();
            assert.deepEqual((await request("GET")).body.data.data, original.data);
            const data = structuredClone(original.data);
            let version = original.version;
            const saveAndReload = async () => {
              const saved = await request("PUT", { data, version });
              assert.equal(saved.status, 200);
              assert.equal(saved.body.data.version, version + 1);
              version++;
              assert.deepEqual((await request("GET")).body.data.data, data);
            };
            // Daily table, all audience/device fields, and every content row.
            data.daily[0].sessions =
              data.daily[0].sessions === 100000000 ? 1 : data.daily[0].sessions + 1;
            data.daily[0].pageviews =
              data.daily[0].pageviews === 100000000 ? 1 : data.daily[0].pageviews + 1;
            data.daily[0].engagementSeconds = 123;
            data.daily[0].bounceRate = 45;
            data.daily.sort((a, b) => a.date.localeCompare(b.date));
            await saveAndReload();
            for (const group of ["sources", "devices", "users"]) {
              for (const key of Object.keys(data[group]))
                data[group][key] = data[group][key] === 100000000 ? 1 : data[group][key] + 1;
            }
            await saveAndReload();
            for (const page of data.pages) {
              page.views = page.views === 100000000 ? 1 : page.views + 1;
              page.engagementSeconds = 125;
            }
            await saveAndReload();
            assert.equal((await request("PUT", { data, version: original.version })).status, 409);
            const invalid = structuredClone(data);
            invalid.daily[0].sessions = -1;
            assert.equal((await request("PUT", { data: invalid, version })).status, 400);
            assert.deepEqual((await service.read()).data, data);
          } finally {
            await app.close();
          }
          throw rollback;
        },
        { timeout: 20000 }
      );
    } catch (error) {
      if (error !== rollback) throw error;
    }
    const restored = await prisma.websiteAnalyticsDemo.findUniqueOrThrow({
      where: { id: "website" },
    });
    assert.deepEqual(restored.data, original.data);
    assert.equal(restored.version, original.version);
    console.log(
      "PASS: HTTP GET/PUT read/save/reload for all three tabs, JWT/roles, conflicts, validation and test-write rollback."
    );
  }
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 5000,
  });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  try {
    await verifyAnalytics(prisma);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

module.exports = { verifyAnalytics };
if (require.main === module)
  main().catch((error) => {
    // Do not print connection strings or database contents.
    console.error("Analytics database verification failed:", error.code || error.name);
    process.exitCode = 1;
  });

import { config } from "dotenv";
import { resolve } from "path";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { ADDITIONAL_SPORTS } from "./additional-sports";

config({ path: [resolve(process.cwd(), ".env"), resolve(__dirname, "../../../../.env")], quiet: true });

async function main() {
  // Docker Compose exposes the local database on port 5433.
  const connectionString = process.env.DATABASE_URL || (process.env.DB_PASSWORD
    ? `postgresql://postgres:${encodeURIComponent(process.env.DB_PASSWORD)}@127.0.0.1:5433/vn_paralympic_sport?schema=public`
    : undefined);
  if (!connectionString) throw new Error("DATABASE_URL or the local Docker DB_PASSWORD is required");
  const pool = new Pool({ connectionString, connectionTimeoutMillis: 5000 });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  try {
    const sports = await prisma.$transaction(
      ADDITIONAL_SPORTS.map((sport) => prisma.sport.upsert({
        where: { slug: sport.slug },
        create: sport,
        // Preserve existing editorial content if this seed is run again.
        update: {},
      })),
    );
    console.log(JSON.stringify(sports.map(({ nameVi, slug, thumbnail }) => ({ nameVi, slug, thumbnail })), null, 2));
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Could not add sports:", error.message);
  process.exitCode = 1;
});

/** E2E testleri için veritabanını sıfırlar, migration'ları uygular ve şablonları yükler. */
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDb } from "../src/db";
import { seedTemplates } from "../src/features/games/seed";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url || !/e2e|test/.test(url)) throw new Error("Güvenlik: sadece adında e2e/test geçen veritabanı sıfırlanır.");
  const { db, client } = createDb(url, { max: 1 });
  try {
    await db.execute(sql`drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;`);
    await migrate(db, { migrationsFolder: "./drizzle" });
    await seedTemplates(db);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

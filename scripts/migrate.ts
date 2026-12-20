/**
 * Bekleyen migration'ları uygular (drizzle-kit gerektirmez). Vercel'de her yayında
 * `vercel-build` içinden çalışır; zaten uygulanmış migration'ları atlar.
 */
import "dotenv/config";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDb } from "../src/db";

async function main() {
  const url = process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL tanımlı değil");
  const { db, client } = createDb(url, { max: 1, prepare: false });
  try {
    await migrate(db, { migrationsFolder: "./drizzle" });
    console.log("✓ Migration'lar uygulandı");
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

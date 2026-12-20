/**
 * Hazır oyun şablonlarını veritabanına yazar (idempotent upsert).
 * Şablon dosyasında silinen bir sınıf, kullanan karakter yoksa DB'den de silinir.
 */
import "dotenv/config";
import { createDb } from "../src/db";
import { seedTemplates } from "../src/features/games/seed";

async function main() {
  const url = process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL tanımlı değil");
  const { db, client } = createDb(url, { max: 1, prepare: false });
  try {
    const result = await seedTemplates(db);
    for (const r of result) console.log(`✓ ${r.name}: ${r.classes} sınıf`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

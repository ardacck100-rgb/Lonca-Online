/// <reference types="node" />
/**
 * İki SQL dosyası üretir (`npm run db:templates`):
 *  - supabase/templates.sql: oyun şablonlarını (src/features/games/templates) veritabanına yazar.
 *    İdempotenttir; her migration'dan sonra çalıştırılır (yerelde `supabase db reset` seed olarak yükler).
 *  - supabase/kurulum.sql: boş bir Supabase projesine tek seferde yapıştırılacak dosya
 *    (tüm migration'lar + şablonlar). CI bu dosyanın güncel olduğunu kontrol eder.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { builtinTemplates } from "../src/features/games/templates";

const out = path.join(__dirname, "..", "supabase", "templates.sql");
const dollar = "$tpl$";

const lines = [
  "-- OTOMATİK ÜRETİLDİ: `npm run db:templates`. Elle düzenlemeyin; kaynak src/features/games/templates/.",
  ...builtinTemplates.map((t, i) => {
    const json = JSON.stringify({ ...t, sortOrder: i });
    if (json.includes(dollar)) throw new Error(`Şablon "${t.key}" içinde ${dollar} geçemez`);
    return `select private.upsert_template(${dollar}${json}${dollar}::jsonb);`;
  }),
  "",
];

writeFileSync(out, lines.join("\n"));
console.log(`${builtinTemplates.length} şablon → ${path.relative(process.cwd(), out)}`);

const migrationsDir = path.join(__dirname, "..", "supabase", "migrations");
const migrations = readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort();
const setup = [
  "-- LONCA ONLINE — İLK KURULUM",
  "-- Boş bir Supabase projesinde SQL Editor'e yapıştırıp bir kez çalıştırın.",
  "-- OTOMATİK ÜRETİLDİ: `npm run db:templates`. Sonraki güncellemeler için docs/YAYINLAMA.md'deki",
  "-- \"Veritabanını güncelle\" iş akışını kullanın; bu dosyayı ikinci kez çalıştırmayın.",
  "",
  ...migrations.map((f) => `-- ===== migrations/${f} =====\n${readFileSync(path.join(migrationsDir, f), "utf8").trim()}\n`),
  "-- ===== migration geçmişi =====",
  "-- Supabase CLI (`supabase db push`) bu migration'ları uygulanmış saysın diye.",
  "create schema if not exists supabase_migrations;",
  "create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);",
  ...migrations.map((f) => {
    const [version, ...rest] = f.replace(/\.sql$/, "").split("_");
    return `insert into supabase_migrations.schema_migrations (version, name) values ('${version}', '${rest.join("_")}') on conflict do nothing;`;
  }),
  "",
  "-- ===== templates.sql =====",
  ...lines,
];
const setupOut = path.join(__dirname, "..", "supabase", "kurulum.sql");
writeFileSync(setupOut, setup.join("\n"));
console.log(`${migrations.length} migration + şablonlar → ${path.relative(process.cwd(), setupOut)}`);

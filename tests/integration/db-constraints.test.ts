/**
 * Veritabanı seviyesindeki güvenceler: kiracı izolasyonu, tek lider, şablon seed'i.
 * TEST_DATABASE_URL tanımlı değilse atlanır. Her çalıştırmada şema sıfırlanır.
 */
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createDb } from "@/db";
import { characters, eventAttendances, events, gameClasses, gameTemplates, guildMembers, guilds, users } from "@/db/schema";
import { listEvents } from "@/features/events/queries";
import { seedTemplates } from "@/features/games/seed";

vi.mock("server-only", () => ({}));
vi.mock("@/db", async (orig) => {
  const mod = await orig<typeof import("@/db")>();
  const url = process.env.TEST_DATABASE_URL;
  return { ...mod, db: url ? mod.createDb(url, { max: 1 }).db : mod.db };
});

const url = process.env.TEST_DATABASE_URL;
const { db, client } = url ? createDb(url, { max: 1 }) : ({} as ReturnType<typeof createDb>);

async function makeUser(id: string) {
  await db.insert(users).values({ id, name: id, email: `${id}@test.local` });
  return id;
}

describe.skipIf(!url)("veritabanı kısıtları", () => {
  let templateId: string;
  let classId: string;

  beforeAll(async () => {
    await db.execute(sql`drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;`);
    await migrate(db, { migrationsFolder: "./drizzle" });
    await seedTemplates(db);
    const [t] = await db.select().from(gameTemplates).where(sql`${gameTemplates.key} = 'knight-online'`);
    templateId = t!.id;
    const [c] = await db.select().from(gameClasses).where(sql`${gameClasses.templateId} = ${templateId}`).limit(1);
    classId = c!.id;
  });

  afterAll(async () => {
    await client?.end();
  });

  async function makeGuild(slug: string, leader: string) {
    const [g] = await db.insert(guilds).values({ slug, name: slug, gameTemplateId: templateId }).returning();
    const [m] = await db.insert(guildMembers).values({ guildId: g!.id, userId: leader, role: "leader" }).returning();
    return { guild: g!, leader: m! };
  }

  it("seed idempotent: iki kez çalışınca kopya oluşmaz", async () => {
    await seedTemplates(db);
    const [{ n }] = (await db.select({ n: sql<number>`count(*)::int` }).from(gameTemplates)) as [{ n: number }];
    expect(n).toBe(4);
  });

  it("bir loncada ikinci lider olamaz", async () => {
    const a = await makeUser("u-lead-a");
    const b = await makeUser("u-lead-b");
    const { guild } = await makeGuild("tek-lider", a);
    await expect(db.insert(guildMembers).values({ guildId: guild.id, userId: b, role: "leader" })).rejects.toThrow();
  });

  it("başka loncanın üyesine karakter bağlanamaz", async () => {
    const a = await makeUser("u-iso-a");
    const b = await makeUser("u-iso-b");
    const g1 = await makeGuild("lonca-bir", a);
    const g2 = await makeGuild("lonca-iki", b);
    await expect(
      db.insert(characters).values({ guildId: g1.guild.id, memberId: g2.leader.id, name: "Sizinti", classId, level: 10 }),
    ).rejects.toThrow();
  });

  it("başka loncanın etkinliğine katılım yazılamaz", async () => {
    const a = await makeUser("u-ev-a");
    const b = await makeUser("u-ev-b");
    const g1 = await makeGuild("ev-bir", a);
    const g2 = await makeGuild("ev-iki", b);
    const [ev] = await db.insert(events).values({ guildId: g1.guild.id, title: "CSW", startsAt: new Date() }).returning();
    await expect(
      db.insert(eventAttendances).values({ guildId: g2.guild.id, eventId: ev!.id, memberId: g2.leader.id, status: "going" }),
    ).rejects.toThrow();
    await expect(
      db.insert(eventAttendances).values({ guildId: g1.guild.id, eventId: ev!.id, memberId: g2.leader.id, status: "going" }),
    ).rejects.toThrow();
  });

  it("karakter adı lonca içinde büyük/küçük harf duyarsız benzersiz", async () => {
    const a = await makeUser("u-name-a");
    const b = await makeUser("u-name-b");
    const { guild, leader } = await makeGuild("isim-test", a);
    const [m2] = await db.insert(guildMembers).values({ guildId: guild.id, userId: b }).returning();
    await db.insert(characters).values({ guildId: guild.id, memberId: leader.id, name: "KaraSovalye", classId, level: 70 });
    await expect(
      db.insert(characters).values({ guildId: guild.id, memberId: m2!.id, name: "karasovalye", classId, level: 60 }),
    ).rejects.toThrow();
  });

  it("karakter silinince katılım kalır, sadece karakter bağı düşer", async () => {
    const a = await makeUser("u-del-a");
    const { guild, leader } = await makeGuild("silme-test", a);
    const [ch] = await db.insert(characters).values({ guildId: guild.id, memberId: leader.id, name: "Gecici", classId, level: 5 }).returning();
    const [ev] = await db.insert(events).values({ guildId: guild.id, title: "Boss", startsAt: new Date() }).returning();
    await db.insert(eventAttendances).values({ guildId: guild.id, eventId: ev!.id, memberId: leader.id, status: "going", characterId: ch!.id });
    await db.execute(sql`delete from characters where id = ${ch!.id}`);
    const rows = await db.select().from(eventAttendances).where(sql`${eventAttendances.eventId} = ${ev!.id}`);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.characterId).toBeNull();
    expect(rows[0]!.memberId).toBe(leader.id);
  });

  it("etkinlik listesi: yaklaşan/geçmiş ayrımı ve katılım sayıları", async () => {
    const a = await makeUser("u-list-a");
    const { guild, leader } = await makeGuild("liste-test", a);
    const hour = 3_600_000;
    const [future] = await db.insert(events).values({ guildId: guild.id, title: "Gelecek", startsAt: new Date(Date.now() + 24 * hour), capacity: 8 }).returning();
    await db.insert(events).values({ guildId: guild.id, title: "Sürüyor", startsAt: new Date(Date.now() - hour), endsAt: new Date(Date.now() + hour) });
    await db.insert(events).values({ guildId: guild.id, title: "Geçti", startsAt: new Date(Date.now() - 48 * hour) });
    await db.insert(eventAttendances).values({ guildId: guild.id, eventId: future!.id, memberId: leader.id, status: "going" });

    const upcoming = await listEvents(guild.id, leader.id, "upcoming");
    expect(upcoming.map((e) => e.title)).toEqual(["Sürüyor", "Gelecek"]);
    expect(upcoming[1]).toMatchObject({ going: 1, maybe: 0, myStatus: "going" });
    const past = await listEvents(guild.id, leader.id, "past");
    expect(past.map((e) => e.title)).toEqual(["Geçti"]);
  });

  it("üyenin birden fazla karakteri olabilir ama tek ana karakteri", async () => {
    const a = await makeUser("u-alt-a");
    const { guild, leader } = await makeGuild("alt-test", a);
    await db.insert(characters).values({ guildId: guild.id, memberId: leader.id, name: "Ana1", classId, level: 80, isMain: true });
    await db.insert(characters).values({ guildId: guild.id, memberId: leader.id, name: "Alt1", classId, level: 50, isMain: false });
    await db.insert(characters).values({ guildId: guild.id, memberId: leader.id, name: "Alt2", classId, level: 40, isMain: false });
    await expect(
      db.insert(characters).values({ guildId: guild.id, memberId: leader.id, name: "Ana2", classId, level: 60, isMain: true }),
    ).rejects.toThrow();
  });
});

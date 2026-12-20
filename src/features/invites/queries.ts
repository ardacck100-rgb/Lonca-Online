import "server-only";
import { count, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { gameTemplates, guildInvites, guildMembers, guilds } from "@/db/schema";
import { inviteProblem } from "./rules";

export async function listInvites(guildId: string) {
  const rows = await db
    .select()
    .from(guildInvites)
    .where(eq(guildInvites.guildId, guildId))
    .orderBy(desc(guildInvites.createdAt))
    .limit(50);
  return rows.map((r) => ({ ...r, problem: inviteProblem(r) }));
}

/** Davet sayfası için herkese açık özet (giriş yapmamış kullanıcı da görebilir). */
export async function getInvitePreview(code: string) {
  const [row] = await db
    .select({ invite: guildInvites, guildId: guilds.id, guildName: guilds.name, slug: guilds.slug, serverName: guilds.serverName, gameName: gameTemplates.name })
    .from(guildInvites)
    .innerJoin(guilds, eq(guilds.id, guildInvites.guildId))
    .innerJoin(gameTemplates, eq(gameTemplates.id, guilds.gameTemplateId))
    .where(eq(guildInvites.code, code))
    .limit(1);
  if (!row) return null;
  const [{ total }] = (await db.select({ total: count() }).from(guildMembers).where(eq(guildMembers.guildId, row.guildId))) as [{ total: number }];
  return { ...row, memberCount: total, problem: inviteProblem(row.invite) };
}

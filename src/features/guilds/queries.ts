import "server-only";
import { asc, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { gameTemplates, guildMembers, guilds } from "@/db/schema";

export async function listMyGuilds(userId: string) {
  const mine = db
    .select({ guildId: guildMembers.guildId, role: guildMembers.role })
    .from(guildMembers)
    .where(eq(guildMembers.userId, userId))
    .as("mine");

  const memberCounts = db
    .select({ guildId: guildMembers.guildId, total: count().as("total") })
    .from(guildMembers)
    .groupBy(guildMembers.guildId)
    .as("member_counts");

  return db
    .select({
      slug: guilds.slug,
      name: guilds.name,
      serverName: guilds.serverName,
      role: mine.role,
      gameName: gameTemplates.name,
      memberCount: memberCounts.total,
    })
    .from(mine)
    .innerJoin(guilds, eq(guilds.id, mine.guildId))
    .innerJoin(gameTemplates, eq(gameTemplates.id, guilds.gameTemplateId))
    .innerJoin(memberCounts, eq(memberCounts.guildId, guilds.id))
    .orderBy(asc(guilds.name));
}

export async function listGameTemplates() {
  return db
    .select({
      key: gameTemplates.key,
      name: gameTemplates.name,
      minLevel: gameTemplates.minLevel,
      maxLevel: gameTemplates.maxLevel,
      partySize: gameTemplates.partySize,
    })
    .from(gameTemplates)
    .orderBy(asc(gameTemplates.sortOrder));
}

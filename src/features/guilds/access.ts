/**
 * Lonca erişim katmanı. Lonca altındaki her sayfa ve Server Action buradan geçer:
 * kullanıcı oturumu + lonca + üyelik + oyun şablonu tek seferde yüklenir.
 * Üye olmayan biri için lonca "yok" sayılır (varlığı bile sızdırılmaz).
 */
import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { gameClasses, gameTemplates, guildMembers, guilds } from "@/db/schema";
import { requireUser } from "@/features/auth/session";
import { can, type GuildAction } from "./permissions";

export const getGuildContext = cache(async (slug: string) => {
  const user = await requireUser(`/lonca/${slug}`);
  const [row] = await db
    .select({ guild: guilds, template: gameTemplates, membership: guildMembers })
    .from(guilds)
    .innerJoin(gameTemplates, eq(gameTemplates.id, guilds.gameTemplateId))
    .innerJoin(guildMembers, and(eq(guildMembers.guildId, guilds.id), eq(guildMembers.userId, user.id)))
    .where(eq(guilds.slug, slug))
    .limit(1);
  if (!row) notFound();

  const classes = await db
    .select()
    .from(gameClasses)
    .where(eq(gameClasses.templateId, row.template.id))
    .orderBy(asc(gameClasses.sortOrder));

  return { user, ...row, classes };
});

export type GuildContext = Awaited<ReturnType<typeof getGuildContext>>;

export class ForbiddenError extends Error {
  constructor(message = "Bu işlem için yetkin yok.") {
    super(message);
  }
}

/** Server Action'larda: erişim + izin. Yetkisizse ForbiddenError fırlatır. */
export async function requireGuildPermission(slug: string, action?: GuildAction) {
  const ctx = await getGuildContext(slug);
  if (action && !can(ctx.membership.role, action)) throw new ForbiddenError();
  return ctx;
}

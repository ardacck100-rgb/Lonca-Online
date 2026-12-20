"use server";

import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { guildInvites, guildMembers, guilds } from "@/db/schema";
import { requireUser } from "@/features/auth/session";
import { requireGuildPermission } from "@/features/guilds/access";
import { invitableRoles } from "@/features/guilds/permissions";
import { randomCode } from "@/features/guilds/slug";
import { fieldErrorsFrom, type ActionState } from "@/lib/action";
import { isUuid } from "@/lib/ids";
import { INVITE_PROBLEM_LABELS, inviteProblem } from "./rules";
import { createInviteSchema } from "./schemas";

export async function createInviteAction(slug: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await requireGuildPermission(slug, "invite.manage");
  const parsed = createInviteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrorsFrom(parsed.error, formData);
  const { role, maxUses, expiresInHours } = parsed.data;
  if (!invitableRoles(ctx.membership.role).includes(role)) {
    return { fieldErrors: { role: "Bu rolle davet oluşturamazsın." }, error: "Formu kontrol edin." };
  }

  await db.insert(guildInvites).values({
    guildId: ctx.guild.id,
    code: randomCode(10),
    role,
    maxUses,
    expiresAt: expiresInHours ? new Date(Date.now() + expiresInHours * 3_600_000) : null,
    createdBy: ctx.user.id,
  });
  revalidatePath(`/lonca/${slug}/uyeler/davet`);
  return { ok: true, message: "Davet linki oluşturuldu." };
}

export async function revokeInviteAction(slug: string, inviteId: string): Promise<void> {
  const ctx = await requireGuildPermission(slug, "invite.manage");
  if (!isUuid(inviteId)) return;
  await db
    .update(guildInvites)
    .set({ revokedAt: new Date() })
    .where(and(eq(guildInvites.id, inviteId), eq(guildInvites.guildId, ctx.guild.id), isNull(guildInvites.revokedAt)));
  revalidatePath(`/lonca/${slug}/uyeler/davet`);
}

/**
 * Daveti kabul et. Davet satırı kilitlenir (FOR UPDATE) ki aynı anda gelen iki kabul
 * kullanım sınırını aşamasın. Zaten üyeyse kullanım hakkı harcanmaz.
 */
export async function acceptInviteAction(code: string): Promise<ActionState> {
  const user = await requireUser(`/davet/${code}`);

  const result = await db.transaction(async (tx) => {
    const [invite] = await tx.select().from(guildInvites).where(eq(guildInvites.code, code)).for("update").limit(1);
    if (!invite) return { error: "Davet bulunamadı." } as const;
    const [guild] = await tx.select({ slug: guilds.slug }).from(guilds).where(eq(guilds.id, invite.guildId));

    const [existing] = await tx
      .select({ id: guildMembers.id })
      .from(guildMembers)
      .where(and(eq(guildMembers.guildId, invite.guildId), eq(guildMembers.userId, user.id)));
    if (existing) return { slug: guild!.slug } as const;

    const problem = inviteProblem(invite);
    if (problem) return { error: INVITE_PROBLEM_LABELS[problem] } as const;

    await tx.insert(guildMembers).values({ guildId: invite.guildId, userId: user.id, role: invite.role });
    await tx
      .update(guildInvites)
      .set({ useCount: sql`${guildInvites.useCount} + 1` })
      .where(eq(guildInvites.id, invite.id));
    return { slug: guild!.slug, joined: true } as const;
  });

  if ("error" in result) return { error: result.error };
  revalidatePath("/loncalar");
  redirect(`/lonca/${result.slug}/uyeler${"joined" in result ? "?hosgeldin=1" : ""}`);
}

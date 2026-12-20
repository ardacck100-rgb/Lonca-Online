"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { characters, guildMembers } from "@/db/schema";
import { requireGuildPermission } from "@/features/guilds/access";
import {
  canChangeRole,
  canEditCharacter,
  canRemoveMember,
  canTransferLeadership,
  GUILD_ROLES,
  type GuildRole,
} from "@/features/guilds/permissions";
import { fieldErrorsFrom, isUniqueViolation, submittedValues, type ActionState } from "@/lib/action";
import { isUuid } from "@/lib/ids";
import { characterSchema, readCharacterForm } from "./schemas";

async function loadTarget(guildId: string, memberId: string) {
  if (!isUuid(memberId)) return null;
  const [target] = await db
    .select({ id: guildMembers.id, userId: guildMembers.userId, role: guildMembers.role })
    .from(guildMembers)
    .where(and(eq(guildMembers.guildId, guildId), eq(guildMembers.id, memberId)))
    .limit(1);
  return target ?? null;
}

function revalidateGuild(slug: string) {
  revalidatePath(`/lonca/${slug}`, "layout");
}

export async function saveCharacterAction(
  slug: string,
  memberId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const ctx = await requireGuildPermission(slug);
  const target = await loadTarget(ctx.guild.id, memberId);
  if (!target) return { error: "Üye bulunamadı." };
  if (!canEditCharacter(ctx.membership.role, target.role, target.id === ctx.membership.id)) {
    return { error: "Bu üyenin karakterini düzenleme yetkin yok." };
  }

  const schema = characterSchema({
    minLevel: ctx.template.minLevel,
    maxLevel: ctx.template.maxLevel,
    classIds: ctx.classes.map((c) => c.id),
    memberFields: ctx.template.memberFields,
  });
  const parsed = schema.safeParse(readCharacterForm(formData));
  if (!parsed.success) {
    const state = fieldErrorsFrom(parsed.error, formData);
    // attributes.kingdom → attr.kingdom (form alan adlarıyla eşleşsin)
    state.fieldErrors = Object.fromEntries(
      Object.entries(state.fieldErrors ?? {}).map(([k, v]) => [k.replace(/^attributes\./, "attr."), v]),
    );
    return state;
  }

  const values = { ...parsed.data, guildId: ctx.guild.id, memberId: target.id, isMain: true };
  try {
    await db
      .insert(characters)
      .values(values)
      .onConflictDoUpdate({
        target: characters.memberId,
        targetWhere: eq(characters.isMain, true),
        set: { name: values.name, classId: values.classId, level: values.level, attributes: values.attributes },
      });
  } catch (err) {
    if (isUniqueViolation(err, "characters_guild_name_uq")) {
      return {
        fieldErrors: { name: "Bu isimde bir karakter loncada zaten kayıtlı." },
        error: "Formu kontrol edin.",
        values: submittedValues(formData),
      };
    }
    throw err;
  }

  revalidateGuild(slug);
  return { ok: true, message: "Karakter kaydedildi." };
}

export async function changeRoleAction(slug: string, memberId: string, formData: FormData): Promise<void> {
  const ctx = await requireGuildPermission(slug);
  const target = await loadTarget(ctx.guild.id, memberId);
  const next = formData.get("role") as GuildRole;
  if (!target || !GUILD_ROLES.includes(next)) return;
  if (!canChangeRole(ctx.membership.role, target.role, next, target.id === ctx.membership.id)) return;

  await db.update(guildMembers).set({ role: next }).where(eq(guildMembers.id, target.id));
  revalidateGuild(slug);
}

export async function transferLeadershipAction(slug: string, memberId: string): Promise<void> {
  const ctx = await requireGuildPermission(slug);
  const target = await loadTarget(ctx.guild.id, memberId);
  if (!target || !canTransferLeadership(ctx.membership.role, target.id === ctx.membership.id)) return;

  // Sıra önemli: "tek lider" indeksi yüzünden önce mevcut lider düşürülür.
  await db.transaction(async (tx) => {
    await tx.update(guildMembers).set({ role: "officer" }).where(eq(guildMembers.id, ctx.membership.id));
    await tx.update(guildMembers).set({ role: "leader" }).where(eq(guildMembers.id, target.id));
  });
  revalidateGuild(slug);
}

export async function removeMemberAction(slug: string, memberId: string): Promise<void> {
  const ctx = await requireGuildPermission(slug);
  const target = await loadTarget(ctx.guild.id, memberId);
  if (!target) return;
  const isSelf = target.id === ctx.membership.id;
  if (!canRemoveMember(ctx.membership.role, target.role, isSelf)) return;

  await db.delete(guildMembers).where(eq(guildMembers.id, target.id));
  if (isSelf) {
    revalidatePath("/loncalar");
    redirect("/loncalar");
  }
  revalidateGuild(slug);
  redirect(`/lonca/${slug}/uyeler`);
}

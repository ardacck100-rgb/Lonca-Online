"use server";

import { and, asc, count, eq } from "drizzle-orm";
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
import { characterSchema, MAX_CHARACTERS_PER_MEMBER, readCharacterForm } from "./schemas";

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

/** Karakter düzenleme yetkisi olan bir hedef üyeyi yükler. */
async function loadEditableTarget(slug: string, memberId: string) {
  const ctx = await requireGuildPermission(slug);
  const target = await loadTarget(ctx.guild.id, memberId);
  if (!target) return { ctx, target: null, error: "Üye bulunamadı." } as const;
  if (!canEditCharacter(ctx.membership.role, target.role, target.id === ctx.membership.id)) {
    return { ctx, target: null, error: "Bu üyenin karakterlerini düzenleme yetkin yok." } as const;
  }
  return { ctx, target, error: null } as const;
}

/**
 * Karakter ekler (`characterId` null) ya da günceller. Üyenin ilk karakteri otomatik ana karakter olur.
 */
export async function saveCharacterAction(
  slug: string,
  memberId: string,
  characterId: string | null,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { ctx, target, error } = await loadEditableTarget(slug, memberId);
  if (!target) return { error };
  if (characterId !== null && !isUuid(characterId)) return { error: "Karakter bulunamadı." };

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

  try {
    if (characterId) {
      const updated = await db
        .update(characters)
        .set(parsed.data)
        .where(and(eq(characters.id, characterId), eq(characters.memberId, target.id), eq(characters.guildId, ctx.guild.id)))
        .returning({ id: characters.id });
      if (updated.length === 0) return { error: "Karakter bulunamadı." };
    } else {
      const [{ total }] = (await db
        .select({ total: count() })
        .from(characters)
        .where(eq(characters.memberId, target.id))) as [{ total: number }];
      if (total >= MAX_CHARACTERS_PER_MEMBER) {
        return { error: `Bir üyenin en fazla ${MAX_CHARACTERS_PER_MEMBER} karakteri olabilir.`, values: submittedValues(formData) };
      }
      await db.insert(characters).values({ ...parsed.data, guildId: ctx.guild.id, memberId: target.id, isMain: total === 0 });
    }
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
  return { ok: true, message: characterId ? "Karakter kaydedildi." : "Karakter eklendi." };
}

/** Ana karakteri değiştirir. "Tek ana karakter" indeksi nedeniyle önce eskisi düşürülür. */
export async function setMainCharacterAction(slug: string, memberId: string, characterId: string): Promise<void> {
  const { ctx, target } = await loadEditableTarget(slug, memberId);
  if (!target || !isUuid(characterId)) return;
  await db.transaction(async (tx) => {
    const [owned] = await tx
      .select({ id: characters.id })
      .from(characters)
      .where(and(eq(characters.id, characterId), eq(characters.memberId, target.id), eq(characters.guildId, ctx.guild.id)));
    if (!owned) return;
    await tx.update(characters).set({ isMain: false }).where(and(eq(characters.memberId, target.id), eq(characters.isMain, true)));
    await tx.update(characters).set({ isMain: true }).where(eq(characters.id, characterId));
  });
  revalidateGuild(slug);
}

/** Karakteri siler; ana karakter silinirse en eski kalan karakter ana olur. */
export async function deleteCharacterAction(slug: string, memberId: string, characterId: string): Promise<void> {
  const { ctx, target } = await loadEditableTarget(slug, memberId);
  if (!target || !isUuid(characterId)) return;
  await db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(characters)
      .where(and(eq(characters.id, characterId), eq(characters.memberId, target.id), eq(characters.guildId, ctx.guild.id)))
      .returning({ isMain: characters.isMain });
    if (!deleted?.isMain) return;
    const [next] = await tx
      .select({ id: characters.id })
      .from(characters)
      .where(eq(characters.memberId, target.id))
      .orderBy(asc(characters.createdAt))
      .limit(1);
    if (next) await tx.update(characters).set({ isMain: true }).where(eq(characters.id, next.id));
  });
  revalidateGuild(slug);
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

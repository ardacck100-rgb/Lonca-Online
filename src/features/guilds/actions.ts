"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { gameTemplates, guildMembers, guilds } from "@/db/schema";
import { requireUser } from "@/features/auth/session";
import { fieldErrorsFrom, isUniqueViolation, submittedValues, type ActionState } from "@/lib/action";
import { requireGuildPermission } from "./access";
import { createGuildSchema, updateGuildSchema } from "./schemas";
import { randomCode, slugify } from "./slug";

export async function createGuildAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = createGuildSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrorsFrom(parsed.error, formData);
  const input = parsed.data;

  const [template] = await db
    .select({ id: gameTemplates.id })
    .from(gameTemplates)
    .where(eq(gameTemplates.key, input.gameTemplateKey))
    .limit(1);
  if (!template) return { fieldErrors: { gameTemplateKey: "Geçersiz oyun seçimi" }, values: submittedValues(formData) };

  // Slug çakışırsa kısa rastgele ek ile tekrar dene.
  const base = slugify(input.name);
  let slug: string | null = null;
  for (let attempt = 0; attempt < 5 && !slug; attempt++) {
    const candidate = attempt === 0 ? base : `${base}-${randomCode(4)}`;
    try {
      await db.transaction(async (tx) => {
        const [guild] = await tx
          .insert(guilds)
          .values({
            slug: candidate,
            name: input.name,
            description: input.description,
            serverName: input.serverName,
            gameTemplateId: template.id,
            createdBy: user.id,
          })
          .returning({ id: guilds.id });
        await tx.insert(guildMembers).values({ guildId: guild!.id, userId: user.id, role: "leader" });
      });
      slug = candidate;
    } catch (err) {
      if (!isUniqueViolation(err, "guilds_slug_unique")) throw err;
    }
  }
  if (!slug) return { error: "Lonca oluşturulamadı, lütfen farklı bir ad deneyin.", values: submittedValues(formData) };

  revalidatePath("/loncalar");
  redirect(`/lonca/${slug}/uyeler?hosgeldin=1`);
}

export async function updateGuildAction(slug: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await requireGuildPermission(slug, "guild.update");
  const parsed = updateGuildSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrorsFrom(parsed.error, formData);

  await db.update(guilds).set(parsed.data).where(eq(guilds.id, ctx.guild.id));
  revalidatePath(`/lonca/${slug}`, "layout");
  return { ok: true, message: "Lonca bilgileri kaydedildi." };
}

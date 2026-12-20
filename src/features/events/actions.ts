"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { characters, eventAttendances, events } from "@/db/schema";
import { requireGuildPermission } from "@/features/guilds/access";
import { fieldErrorsFrom, type ActionState } from "@/lib/action";
import { isUuid } from "@/lib/ids";
import { attendanceProblem } from "./rules";
import { attendanceSchema, eventSchema } from "./schemas";

function revalidateEvents(slug: string) {
  revalidatePath(`/lonca/${slug}`, "layout");
}

async function parseEvent(slug: string, formData: FormData) {
  const ctx = await requireGuildPermission(slug, "event.manage");
  const parsed = eventSchema({
    timeZone: ctx.guild.timezone,
    maxLevel: ctx.template.maxLevel,
    presetKeys: ctx.template.eventPresets.map((p) => p.key),
  }).safeParse(
    Object.fromEntries(formData),
  );
  return { ctx, parsed };
}

export async function createEventAction(slug: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const { ctx, parsed } = await parseEvent(slug, formData);
  if (!parsed.success) return fieldErrorsFrom(parsed.error, formData);

  const [created] = await db
    .insert(events)
    .values({ ...parsed.data, guildId: ctx.guild.id, createdBy: ctx.user.id })
    .returning({ id: events.id });
  revalidateEvents(slug);
  redirect(`/lonca/${slug}/etkinlikler/${created!.id}`);
}

export async function updateEventAction(
  slug: string,
  eventId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { ctx, parsed } = await parseEvent(slug, formData);
  if (!isUuid(eventId)) return { error: "Etkinlik bulunamadı." };
  if (!parsed.success) return fieldErrorsFrom(parsed.error, formData);

  const updated = await db
    .update(events)
    .set(parsed.data)
    .where(and(eq(events.id, eventId), eq(events.guildId, ctx.guild.id)))
    .returning({ id: events.id });
  if (updated.length === 0) return { error: "Etkinlik bulunamadı." };
  revalidateEvents(slug);
  redirect(`/lonca/${slug}/etkinlikler/${eventId}`);
}

export async function setEventStatusAction(slug: string, eventId: string, status: "scheduled" | "cancelled") {
  const ctx = await requireGuildPermission(slug, "event.manage");
  if (!isUuid(eventId)) return;
  await db
    .update(events)
    .set({ status })
    .where(and(eq(events.id, eventId), eq(events.guildId, ctx.guild.id)));
  revalidateEvents(slug);
}

export async function deleteEventAction(slug: string, eventId: string) {
  const ctx = await requireGuildPermission(slug, "event.manage");
  if (!isUuid(eventId)) return;
  await db.delete(events).where(and(eq(events.id, eventId), eq(events.guildId, ctx.guild.id)));
  revalidateEvents(slug);
  redirect(`/lonca/${slug}/etkinlikler`);
}

/**
 * Katılım durumu. Etkinlik satırı kilitlenir; böylece kontenjan kontrolü ile yazma
 * arasına başka bir "katılıyorum" giremez.
 */
export async function setAttendanceAction(
  slug: string,
  eventId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const ctx = await requireGuildPermission(slug);
  if (!isUuid(eventId)) return { error: "Etkinlik bulunamadı." };
  const parsed = attendanceSchema.safeParse({ status: formData.get("status"), note: formData.get("note") ?? "" });
  if (!parsed.success) return fieldErrorsFrom(parsed.error, formData);
  const { status, note } = parsed.data;
  const memberId = ctx.membership.id;

  const error = await db.transaction(async (tx) => {
    const [event] = await tx
      .select({ status: events.status, capacity: events.capacity, minLevel: events.minLevel, startsAt: events.startsAt })
      .from(events)
      .where(and(eq(events.id, eventId), eq(events.guildId, ctx.guild.id)))
      .for("update")
      .limit(1);
    if (!event) return "Etkinlik bulunamadı.";
    if (event.status === "cancelled") return "Bu etkinlik iptal edildi.";

    const [current] = await tx
      .select({ status: eventAttendances.status })
      .from(eventAttendances)
      .where(and(eq(eventAttendances.eventId, eventId), eq(eventAttendances.memberId, memberId)));
    const [{ going }] = (await tx
      .select({ going: sql<number>`count(*)`.mapWith(Number) })
      .from(eventAttendances)
      .where(and(eq(eventAttendances.eventId, eventId), eq(eventAttendances.status, "going")))) as [{ going: number }];
    // Seçilen karakter (yoksa ana karakter). Başka üyenin karakteri seçilemez.
    const requested = formData.get("characterId");
    const [character] = await tx
      .select({ id: characters.id, level: characters.level })
      .from(characters)
      .where(
        and(
          eq(characters.memberId, memberId),
          isUuid(requested) ? eq(characters.id, requested) : eq(characters.isMain, true),
        ),
      );
    if (isUuid(requested) && !character) return "Seçilen karakter bulunamadı.";

    const problem = attendanceProblem({
      status,
      currentStatus: current?.status ?? null,
      goingCount: going,
      capacity: event.capacity,
      minLevel: event.minLevel,
      characterLevel: character?.level ?? null,
    });
    if (problem) return problem;

    await tx
      .insert(eventAttendances)
      .values({ guildId: ctx.guild.id, eventId, memberId, status, note, characterId: character?.id ?? null })
      .onConflictDoUpdate({
        target: [eventAttendances.eventId, eventAttendances.memberId],
        set: { status, note, characterId: character?.id ?? null, respondedAt: new Date() },
      });
    return null;
  });

  if (error) return { error };
  revalidateEvents(slug);
  return { ok: true };
}

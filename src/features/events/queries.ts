import "server-only";
import { and, asc, desc, eq, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { characters, eventAttendances, events, gameClasses, guildMembers, users } from "@/db/schema";

/** Bitmemiş etkinlikler "yaklaşan" sayılır (başlamış ama sürmekte olan dahil). */
function endOf() {
  return sql`coalesce(${events.endsAt}, ${events.startsAt} + interval '2 hours')`;
}

export async function listEvents(guildId: string, memberId: string, when: "upcoming" | "past", limit = 50) {
  // Ham SQL karşılaştırmasında sürücü Date'i dönüştürmez; ISO metin + açık tip kullanılır.
  const now = sql`${new Date().toISOString()}::timestamptz`;
  const counts = db
    .select({
      eventId: eventAttendances.eventId,
      going: sql<number>`count(*) filter (where ${eventAttendances.status} = 'going')`.mapWith(Number).as("going"),
      maybe: sql<number>`count(*) filter (where ${eventAttendances.status} = 'maybe')`.mapWith(Number).as("maybe"),
    })
    .from(eventAttendances)
    .where(eq(eventAttendances.guildId, guildId))
    .groupBy(eventAttendances.eventId)
    .as("counts");

  const mine = db
    .select({ eventId: eventAttendances.eventId, status: eventAttendances.status })
    .from(eventAttendances)
    .where(eq(eventAttendances.memberId, memberId))
    .as("mine");

  return db
    .select({
      id: events.id,
      title: events.title,
      type: events.type,
      status: events.status,
      startsAt: events.startsAt,
      endsAt: events.endsAt,
      location: events.location,
      capacity: events.capacity,
      minLevel: events.minLevel,
      going: sql<number>`coalesce(${counts.going}, 0)`.mapWith(Number),
      maybe: sql<number>`coalesce(${counts.maybe}, 0)`.mapWith(Number),
      myStatus: mine.status,
    })
    .from(events)
    .leftJoin(counts, eq(counts.eventId, events.id))
    .leftJoin(mine, eq(mine.eventId, events.id))
    .where(and(eq(events.guildId, guildId), when === "upcoming" ? sql`${endOf()} >= ${now}` : sql`${endOf()} < ${now}`))
    .orderBy(when === "upcoming" ? asc(events.startsAt) : desc(events.startsAt))
    .limit(limit);
}

export type EventListItem = Awaited<ReturnType<typeof listEvents>>[number];

export async function getEvent(guildId: string, eventId: string) {
  const [event] = await db
    .select({ event: events, createdByName: users.name })
    .from(events)
    .leftJoin(users, eq(users.id, events.createdBy))
    .where(and(eq(events.guildId, guildId), eq(events.id, eventId)))
    .limit(1);
  return event ?? null;
}

/**
 * Etkinliğe yanıt veren üyeler, seçtikleri (yoksa ana) karakterleriyle.
 * Party önerisi ileride doğrudan bu listeyi kullanacak.
 */
export async function listAttendees(guildId: string, eventId: string) {
  return db
    .select({
      memberId: guildMembers.id,
      status: eventAttendances.status,
      characterId: eventAttendances.characterId,
      note: eventAttendances.note,
      respondedAt: eventAttendances.respondedAt,
      userName: users.name,
      characterName: characters.name,
      level: characters.level,
      className: gameClasses.name,
      classColor: gameClasses.color,
      archetype: gameClasses.archetype,
    })
    .from(eventAttendances)
    .innerJoin(guildMembers, eq(guildMembers.id, eventAttendances.memberId))
    .innerJoin(users, eq(users.id, guildMembers.userId))
    .leftJoin(
      characters,
      or(
        eq(characters.id, eventAttendances.characterId),
        and(sql`${eventAttendances.characterId} is null`, eq(characters.memberId, guildMembers.id), eq(characters.isMain, true)),
      ),
    )
    .leftJoin(gameClasses, eq(gameClasses.id, characters.classId))
    .where(and(eq(eventAttendances.guildId, guildId), eq(eventAttendances.eventId, eventId)))
    .orderBy(asc(eventAttendances.respondedAt));
}

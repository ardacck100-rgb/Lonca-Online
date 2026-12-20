import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { characters, gameClasses, guildMembers, users } from "@/db/schema";

const memberSelection = {
  memberId: guildMembers.id,
  userId: guildMembers.userId,
  role: guildMembers.role,
  joinedAt: guildMembers.joinedAt,
  userName: users.name,
  userImage: users.image,
  characterId: characters.id,
  characterName: characters.name,
  level: characters.level,
  attributes: characters.attributes,
  classId: gameClasses.id,
  className: gameClasses.name,
  classColor: gameClasses.color,
  archetype: gameClasses.archetype,
};

function membersQuery() {
  return db
    .select(memberSelection)
    .from(guildMembers)
    .innerJoin(users, eq(users.id, guildMembers.userId))
    .leftJoin(characters, and(eq(characters.memberId, guildMembers.id), eq(characters.isMain, true)))
    .leftJoin(gameClasses, eq(gameClasses.id, characters.classId))
    .$dynamic();
}

export type MemberRow = Awaited<ReturnType<typeof listMembers>>[number];

const ROLE_ORDER = { leader: 0, officer: 1, member: 2 } as const;

/** Üye listesi: rol sırası, sonra level (yüksekten), sonra isim. */
export async function listMembers(guildId: string) {
  const rows = await membersQuery().where(eq(guildMembers.guildId, guildId)).orderBy(asc(users.name));
  return rows.sort(
    (a, b) =>
      ROLE_ORDER[a.role] - ROLE_ORDER[b.role] ||
      (b.level ?? 0) - (a.level ?? 0) ||
      (a.characterName ?? a.userName).localeCompare(b.characterName ?? b.userName, "tr"),
  );
}

export async function getMember(guildId: string, memberId: string) {
  const [row] = await membersQuery()
    .where(and(eq(guildMembers.guildId, guildId), eq(guildMembers.id, memberId)))
    .limit(1);
  return row ?? null;
}

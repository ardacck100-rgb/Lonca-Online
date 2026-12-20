import { unwrap } from "@/lib/api";
import type { Database } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";
import type { CharacterAttributes } from "@/features/games/member-fields";

export type MemberOverview = Database["public"]["Views"]["member_overview"]["Row"];
export type Character = Omit<Database["public"]["Tables"]["characters"]["Row"], "attributes"> & {
  attributes: CharacterAttributes;
};

const ROLE_ORDER = { leader: 0, officer: 1, member: 2 } as const;

export async function listMembers(guildId: string): Promise<MemberOverview[]> {
  const rows = unwrap(await supabase.from("member_overview").select("*").eq("guild_id", guildId));
  return rows.sort(
    (a, b) =>
      ROLE_ORDER[a.role!] - ROLE_ORDER[b.role!] ||
      (b.main_character_level ?? 0) - (a.main_character_level ?? 0) ||
      (a.name ?? "").localeCompare(b.name ?? "", "tr"),
  );
}

export async function getMember(memberId: string) {
  return unwrap(await supabase.from("member_overview").select("*").eq("id", memberId).maybeSingle());
}

export async function listCharacters(memberId: string): Promise<Character[]> {
  const rows = unwrap(
    await supabase.from("characters").select("*").eq("member_id", memberId).order("is_main", { ascending: false }).order("created_at"),
  );
  return rows as Character[];
}

export async function getCharacter(characterId: string): Promise<Character | null> {
  return unwrap(await supabase.from("characters").select("*").eq("id", characterId).maybeSingle()) as Character | null;
}

export async function listCharactersByIds(ids: string[]): Promise<Character[]> {
  if (!ids.length) return [];
  return unwrap(await supabase.from("characters").select("*").in("id", ids)) as Character[];
}

import { unwrap } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import type { MemberFieldDefinition } from "@/features/games/member-fields";
import type { EventPresetDefinition } from "@/features/games/define";
import type { Database } from "@/lib/database.types";

type Tables = Database["public"]["Tables"];
export type GameClass = Tables["game_classes"]["Row"];
export type GameTemplate = Omit<Tables["game_templates"]["Row"], "member_fields" | "event_presets"> & {
  member_fields: MemberFieldDefinition[];
  event_presets: EventPresetDefinition[];
};
export type GameTemplateWithClasses = GameTemplate & { game_classes: GameClass[] };

export async function listMyGuilds() {
  return unwrap(await supabase.from("my_guilds").select("*").order("name"));
}

export async function listTemplates(): Promise<GameTemplateWithClasses[]> {
  const rows = unwrap(
    await supabase.from("game_templates").select("*, game_classes(*)").order("sort_order").order("sort_order", { referencedTable: "game_classes" }),
  );
  return rows as unknown as GameTemplateWithClasses[];
}

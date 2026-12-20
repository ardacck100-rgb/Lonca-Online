import { createContext, useContext } from "react";
import type { MemberFieldDefinition } from "@/features/games/member-fields";
import type { EventPresetDefinition } from "@/features/games/define";
import { can, type GuildAction, type GuildRole } from "@/features/guilds/permissions";
import { unwrap } from "@/lib/api";
import type { Database } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";
import type { GameClass, GameTemplate } from "./queries";

export type Guild = Database["public"]["Tables"]["guilds"]["Row"];

export type GuildContextValue = {
  guild: Guild;
  template: GameTemplate;
  classes: GameClass[];
  classById: Map<string, GameClass>;
  memberFields: MemberFieldDefinition[];
  eventPresets: EventPresetDefinition[];
  me: { memberId: string; role: GuildRole };
  can: (action: GuildAction) => boolean;
  reload: () => void;
};

export async function loadGuildContext(guildId: string, userId: string) {
  const [guildRes, meRes] = await Promise.all([
    supabase
      .from("guilds")
      .select("*, game_templates(*, game_classes(*))")
      .eq("id", guildId)
      .order("sort_order", { referencedTable: "game_templates.game_classes" })
      .maybeSingle(),
    supabase.from("guild_members").select("id, role").eq("guild_id", guildId).eq("user_id", userId).maybeSingle(),
  ]);
  const row = unwrap(guildRes);
  const me = unwrap(meRes);
  if (!row || !me) return null;
  const { game_templates, ...guild } = row;
  const { game_classes, ...template } = game_templates as unknown as GameTemplate & { game_classes: GameClass[] };
  const classes = [...game_classes].sort((a, b) => a.sort_order - b.sort_order);
  return {
    guild: guild as Guild,
    template,
    classes,
    classById: new Map(classes.map((c) => [c.id, c])),
    memberFields: template.member_fields ?? [],
    eventPresets: template.event_presets ?? [],
    me: { memberId: me.id, role: me.role },
  };
}

export const GuildContext = createContext<GuildContextValue | null>(null);

export function useGuild(): GuildContextValue {
  const ctx = useContext(GuildContext);
  if (!ctx) throw new Error("useGuild GuildContext dışında kullanıldı");
  return ctx;
}

export function makeGuildContext(data: NonNullable<Awaited<ReturnType<typeof loadGuildContext>>>, reload: () => void): GuildContextValue {
  return { ...data, can: (action) => can(data.me.role, action), reload };
}

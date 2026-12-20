import { unwrap } from "@/lib/api";
import { WEB_URL } from "@/lib/config";
import { inviteLink } from "./parse";
import { supabase } from "@/lib/supabase";

export async function listActiveInvites(guildId: string) {
  const rows = unwrap(
    await supabase
      .from("guild_invites")
      .select("*")
      .eq("guild_id", guildId)
      .is("revoked_at", null)
      .order("created_at", { ascending: false })
      .limit(50),
  );
  const now = Date.now();
  return rows.filter(
    (i) => (!i.expires_at || Date.parse(i.expires_at) > now) && (i.max_uses === null || i.use_count < i.max_uses),
  );
}

/** Davet paylaşım metni. placeholderName verilirse kişiye ayrılmış yerden bahseder. */
export function inviteMessage(guildName: string, code: string, placeholderName?: string) {
  const intro = placeholderName
    ? `${guildName} loncasında senin için yer ayırdık (${placeholderName}).`
    : `${guildName} loncasına katıl!`;
  return `${intro} Bağlantıya dokun: ${inviteLink(code, WEB_URL)}\nAçılmazsa Lonca Online uygulamasında "Davet koduyla katıl"a dokun ve bu kodu gir: ${code.toUpperCase()}`;
}

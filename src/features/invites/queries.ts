import { unwrap } from "@/lib/api";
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

export function inviteMessage(guildName: string, code: string) {
  return `${guildName} loncasına katıl! Lonca Online uygulamasında "Davet koduyla katıl"a dokun ve bu kodu gir: ${code.toUpperCase()}\nlonca://davet/${code}`;
}

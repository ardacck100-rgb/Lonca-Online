/**
 * v0.2 veritabanı davranışları: tekrarlayan etkinlikler ve hesap silme.
 * Yerel Supabase gerektirir (bkz. api.test.ts).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { myMemberId, rpc, rpcError, signUp, SUPABASE_URL, templateClasses, type TestUser } from "./helpers";

const d = SUPABASE_URL ? describe : describe.skip;

async function newGuild(leader: TestUser, name: string) {
  return rpc<string>(leader, "create_guild", { p_name: name, p_game_key: "metin2", p_timezone: "Europe/Berlin" });
}

async function join(user: TestUser, owner: TestUser, guildId: string) {
  const code = await rpc<string>(owner, "create_invite", { p_guild_id: guildId });
  await rpc(user, "accept_invite", { p_code: code });
}

d("v0.2", () => {
  describe("tekrarlayan etkinlikler", () => {
    let leader: TestUser;
    let guildId: string;

    beforeAll(async () => {
      leader = await signUp("Seri Lider");
      guildId = await newGuild(leader, "Haftalık Lonca");
    });

    it("haftalık tekrar yerel saati korur (yaz saati geçişinde de)", async () => {
      // 2027-03-27 21:00 Berlin (UTC+1); 28 Mart'ta yaz saatine geçilir → 2027-04-03 21:00 Berlin (UTC+2)
      const first = await rpc<string>(leader, "save_event", {
        p_guild_id: guildId,
        p_event_id: null,
        p_title: "Lonca Savaşı",
        p_type: "pvp",
        p_starts_at: "2027-03-27T20:00:00Z",
        p_duration_minutes: 60,
        p_repeat_weeks: 2,
      });
      const { data } = await leader.client
        .from("events")
        .select("id, starts_at, ends_at, series_id")
        .eq("guild_id", guildId)
        .order("starts_at");
      expect(data).toHaveLength(3);
      expect(data![0].id).toBe(first);
      expect(new Set(data!.map((e) => e.series_id)).size).toBe(1);
      expect(data![0].series_id).not.toBeNull();
      expect(data!.map((e) => new Date(e.starts_at).toISOString())).toEqual([
        "2027-03-27T20:00:00.000Z",
        "2027-04-03T19:00:00.000Z",
        "2027-04-10T19:00:00.000Z",
      ]);
      expect(new Date(data![1].ends_at!).getTime() - new Date(data![1].starts_at).getTime()).toBe(3_600_000);
    });

    it("tekrar sınırı 12 hafta; tekrarsız etkinliğin serisi yok", async () => {
      const err = await rpcError(leader, "save_event", {
        p_guild_id: guildId,
        p_event_id: null,
        p_title: "Çok uzun",
        p_type: "pvp",
        p_starts_at: "2027-05-01T18:00:00Z",
        p_repeat_weeks: 12,
      });
      expect(err.hint).toBe("repeatWeeks");
      const id = await rpc<string>(leader, "save_event", {
        p_guild_id: guildId,
        p_event_id: null,
        p_title: "Tek seferlik",
        p_type: "other",
        p_starts_at: "2027-05-01T18:00:00Z",
      });
      const { data } = await leader.client.from("event_overview").select("series_id").eq("id", id).single();
      expect(data?.series_id).toBeNull();
    });

    it("bu ve sonrakileri sil; yalnız bunu sil", async () => {
      const { data: series } = await leader.client
        .from("events")
        .select("id")
        .eq("guild_id", guildId)
        .not("series_id", "is", null)
        .order("starts_at");
      expect(await rpc<number>(leader, "delete_event", { p_event_id: series![1].id, p_scope: "following" })).toBe(2);
      const { count } = await leader.client
        .from("events")
        .select("id", { count: "exact", head: true })
        .eq("guild_id", guildId)
        .not("series_id", "is", null);
      expect(count).toBe(1);
      expect(await rpc<number>(leader, "delete_event", { p_event_id: series![0].id })).toBe(1);
    });
  });

  describe("hesap silme", () => {
    it("başka üyesi olan loncanın lideri önce devretmeli", async () => {
      const [leader, member] = await Promise.all([signUp("Silinecek Lider"), signUp("Kalan Uye")]);
      const guildId = await newGuild(leader, "Devir Loncası");
      await join(member, leader, guildId);
      const err = await rpcError(leader, "delete_my_account");
      expect(err.message).toContain("Devir Loncası");
      const { data } = await leader.client.auth.getUser();
      expect(data.user?.id).toBe(leader.id);
    });

    it("yalnız loncası silinir, diğer loncada hesapsız üyeye dönüşür, giriş hesabı gider", async () => {
      const [owner, leaving] = await Promise.all([signUp("Kalici Lider"), signUp("Ayrilan Oyuncu")]);
      const mainGuild = await newGuild(owner, "Kalıcı Lonca");
      await join(leaving, owner, mainGuild);
      const soloGuild = await newGuild(leaving, "Tek Kişilik");
      const m2 = await templateClasses(leaving, "metin2");
      const memberId = await myMemberId(leaving, mainGuild);
      await rpc(leaving, "save_character", {
        p_member_id: memberId,
        p_character_id: null,
        p_name: "Ayrilan",
        p_class_id: m2.classId(m2.template.game_classes[0].key),
        p_level: 90,
        p_attributes: { kingdom: "shinsoo" },
      });

      await rpc(leaving, "delete_my_account");

      const { data: members } = await owner.client
        .from("member_overview")
        .select("id, name, is_placeholder, role, character_count")
        .eq("guild_id", mainGuild);
      const kept = members!.find((m) => m.id === memberId);
      expect(kept).toMatchObject({ name: "Ayrilan Oyuncu", is_placeholder: true, role: "member", character_count: 1 });

      const { count } = await owner.client.from("guilds").select("id", { count: "exact", head: true }).eq("id", soloGuild);
      expect(count).toBe(0);

      const { error } = await leaving.client.auth.refreshSession();
      expect(error).not.toBeNull();
      const relogin = await leaving.client.auth.signInWithPassword({ email: leaving.email, password: "parola-123456" });
      expect(relogin.error).not.toBeNull();
    });
  });
});

/**
 * Veritabanı API'sinin (RLS + RPC) davranış testleri. Yerel Supabase gerektirir:
 *   npx supabase start  →  TEST_SUPABASE_URL=http://127.0.0.1:54321 TEST_SUPABASE_KEY=<publishable> npm test
 */
import { beforeAll, describe, expect, it } from "vitest";
import { anonClient, myMemberId, rpc, rpcError, signUp, SUPABASE_URL, templateClasses, type TestUser } from "./helpers";

const d = SUPABASE_URL ? describe : describe.skip;
const inHours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();

d("Supabase API", () => {
  let leader: TestUser;
  let member: TestUser;
  let outsider: TestUser;
  let guildId: string;
  let ko: Awaited<ReturnType<typeof templateClasses>>;

  beforeAll(async () => {
    [leader, member, outsider] = await Promise.all([signUp("Lider"), signUp("Uye"), signUp("Yabanci")]);
    ko = await templateClasses(leader, "knight-online");
    guildId = await rpc<string>(leader, "create_guild", {
      p_name: "Ölümsüz Şövalyeler",
      p_game_key: "knight-online",
      p_server_name: "Zero",
    });
    const code = await rpc<string>(leader, "create_invite", { p_guild_id: guildId });
    await rpc(member, "accept_invite", { p_code: code });
  });

  describe("kayıt ve şablonlar", () => {
    it("kayıtta profil oluşur", async () => {
      const { data } = await leader.client.from("profiles").select("display_name").eq("id", leader.id).single();
      expect(data?.display_name).toBe("Lider");
    });

    it("şablonlar giriş yapmadan okunur", async () => {
      const { data } = await anonClient().from("game_templates").select("key, max_level").order("sort_order");
      expect(data?.map((t) => t.key)).toEqual(["knight-online", "rise-online", "metin2", "generic"]);
      expect(data?.[0]?.max_level).toBe(83);
    });

    it("tablolara doğrudan yazılamaz", async () => {
      const { error } = await leader.client.from("guilds").update({ name: "Hack" }).eq("id", guildId).select();
      expect(error).not.toBeNull();
      const { error: e2 } = await leader.client
        .from("guild_members")
        .insert({ guild_id: guildId, user_id: outsider.id, role: "leader" });
      expect(e2).not.toBeNull();
    });
  });

  describe("lonca ve kiracı izolasyonu", () => {
    it("kurucu lider olur, slug Türkçe karakterden arındırılır", async () => {
      const { data } = await leader.client.from("my_guilds").select("*").eq("id", guildId).single();
      expect(data).toMatchObject({ my_role: "leader", member_count: 2, game_key: "knight-online" });
      const { data: g } = await leader.client.from("guilds").select("slug").eq("id", guildId).single();
      expect(g?.slug).toMatch(/^olumsuz-sovalyeler/);
    });

    it("üye olmayan loncayı ve verilerini göremez", async () => {
      for (const table of ["guilds", "guild_members", "characters", "events", "member_overview", "event_overview"]) {
        const col = table === "guilds" ? "id" : "guild_id";
        const { data } = await outsider.client.from(table).select("*").eq(col, guildId);
        expect(data, table).toEqual([]);
      }
    });

    it("geçersiz girdiler alan adıyla reddedilir", async () => {
      const e = await rpcError(leader, "create_guild", { p_name: "ab", p_game_key: "metin2" });
      expect(e.hint).toBe("name");
      const e2 = await rpcError(leader, "create_guild", { p_name: "Test Lonca", p_game_key: "yok" });
      expect(e2.hint).toBe("gameKey");
      const e3 = await rpcError(leader, "create_guild", {
        p_name: "Test Lonca",
        p_game_key: "metin2",
        p_timezone: "Mars/Olympus",
      });
      expect(e3.hint).toBe("timezone");
    });

    it("yalnız lider lonca ayarlarını değiştirir", async () => {
      const e = await rpcError(member, "update_guild", { p_guild_id: guildId, p_name: "Yeni Ad" });
      expect(e.message).toMatch(/yetkin yok/);
    });
  });

  describe("davetler", () => {
    it("yardımcı rolüyle davet ve kullanım sınırı", async () => {
      const code = await rpc<string>(leader, "create_invite", {
        p_guild_id: guildId,
        p_role: "officer",
        p_max_uses: 1,
      });
      const [preview] = await rpc<{ guild_name: string; problem: string | null; role: string }[]>(
        outsider,
        "get_invite",
        { p_code: code.toUpperCase() },
      );
      expect(preview).toMatchObject({ guild_name: "Ölümsüz Şövalyeler", problem: null, role: "officer" });

      const officer = await signUp("Yardimci");
      await rpc(officer, "accept_invite", { p_code: code });
      const { data } = await officer.client.from("my_guilds").select("my_role").eq("id", guildId).single();
      expect(data?.my_role).toBe("officer");

      const e = await rpcError(outsider, "accept_invite", { p_code: code });
      expect(e.message).toMatch(/kullanım hakkı dolmuş/);

      // Yardımcı sadece "üye" daveti oluşturabilir.
      const e2 = await rpcError(officer, "create_invite", { p_guild_id: guildId, p_role: "officer" });
      expect(e2.hint).toBe("role");
      await rpc(leader, "remove_member", { p_member_id: await myMemberId(officer, guildId) });
    });

    it("iptal edilen davet kullanılamaz; davetleri sadece yönetim görür", async () => {
      const code = await rpc<string>(leader, "create_invite", { p_guild_id: guildId });
      const { data: inv } = await leader.client.from("guild_invites").select("id").eq("code", code).single();
      await rpc(leader, "revoke_invite", { p_invite_id: inv!.id });
      const e = await rpcError(outsider, "accept_invite", { p_code: code });
      expect(e.message).toMatch(/iptal/);
      const { data } = await member.client.from("guild_invites").select("id").eq("guild_id", guildId);
      expect(data).toEqual([]);
      const e2 = await rpcError(member, "create_invite", { p_guild_id: guildId });
      expect(e2.message).toMatch(/yetkin yok/);
    });
  });

  describe("karakterler", () => {
    it("ilk karakter ana olur, şablon kuralları uygulanır", async () => {
      const mid = await myMemberId(member, guildId);
      const save = (args: Record<string, unknown>) =>
        rpc<string>(member, "save_character", {
          p_member_id: mid,
          p_character_id: null,
          p_name: "BeyazRahip",
          p_class_id: ko.classId("priest"),
          p_level: 70,
          p_attributes: { nation: "karus" },
          ...args,
        });

      expect((await rpcError(member, "save_character", { p_member_id: mid, p_character_id: null, p_name: "X", p_class_id: ko.classId("priest"), p_level: 70 })).hint).toBe("name");
      expect((await rpcError(member, "save_character", { p_member_id: mid, p_character_id: null, p_name: "BeyazRahip", p_class_id: ko.classId("priest"), p_level: 84 })).hint).toBe("level");
      const metin2 = await templateClasses(member, "metin2");
      expect((await rpcError(member, "save_character", { p_member_id: mid, p_character_id: null, p_name: "BeyazRahip", p_class_id: metin2.classId("sura"), p_level: 70 })).hint).toBe("classId");
      expect((await rpcError(member, "save_character", { p_member_id: mid, p_character_id: null, p_name: "BeyazRahip", p_class_id: ko.classId("priest"), p_level: 70, p_attributes: { nation: "mars" } })).hint).toBe("attr.nation");

      const first = await save({ p_attributes: { nation: "karus", hack: "x" } });
      const second = await save({ p_name: "GolgeOkcu", p_class_id: ko.classId("rogue-archer"), p_level: 80 });
      const { data } = await member.client.from("characters").select("id, is_main, attributes").eq("member_id", mid).order("created_at");
      expect(data).toEqual([
        { id: first, is_main: true, attributes: { nation: "karus" } },
        { id: second, is_main: false, attributes: { nation: "karus" } },
      ]);

      // İsim loncada benzersiz (büyük/küçük harf duyarsız).
      const dup = await rpcError(member, "save_character", { p_member_id: mid, p_character_id: null, p_name: "beyazrahip", p_class_id: ko.classId("priest"), p_level: 70 });
      expect(dup.hint).toBe("name");

      await rpc(member, "set_main_character", { p_character_id: second });
      await rpc(member, "delete_character", { p_character_id: second });
      const { data: after } = await member.client.from("characters").select("id, is_main").eq("member_id", mid);
      expect(after).toEqual([{ id: first, is_main: true }]);
    });

    it("üye liderin karakterine dokunamaz; lider üyeninkini düzenleyebilir", async () => {
      const leaderMid = await myMemberId(leader, guildId);
      const e = await rpcError(member, "save_character", { p_member_id: leaderMid, p_character_id: null, p_name: "Sahte", p_class_id: ko.classId("warrior"), p_level: 80 });
      expect(e.message).toMatch(/yetkin yok/);

      await rpc(leader, "save_character", { p_member_id: leaderMid, p_character_id: null, p_name: "KaraSovalye", p_class_id: ko.classId("warrior"), p_level: 83 });
      const memberMid = await myMemberId(member, guildId);
      const { data: c } = await leader.client.from("characters").select("id").eq("member_id", memberMid).single();
      await rpc(leader, "save_character", { p_member_id: memberMid, p_character_id: c!.id, p_name: "BeyazRahip", p_class_id: ko.classId("priest"), p_level: 71 });
    });

    it("başka loncanın üyesine karakter eklenemez", async () => {
      const otherGuild = await rpc<string>(outsider, "create_guild", { p_name: "Başka Lonca", p_game_key: "knight-online" });
      const otherMid = await myMemberId(outsider, otherGuild);
      const e = await rpcError(leader, "save_character", { p_member_id: otherMid, p_character_id: null, p_name: "Sizinti", p_class_id: ko.classId("warrior"), p_level: 50 });
      expect(e.message).toMatch(/erişimin yok/);
    });

    it("üye özeti ana karakteri ve karakter sayısını gösterir", async () => {
      const { data } = await member.client.from("member_overview").select("name, role, main_character_name, character_count, is_me").eq("guild_id", guildId).order("role");
      expect(data).toEqual([
        { name: "Lider", role: "leader", main_character_name: "KaraSovalye", character_count: 1, is_me: false },
        { name: "Uye", role: "member", main_character_name: "BeyazRahip", character_count: 1, is_me: true },
      ]);
    });
  });

  describe("etkinlikler ve katılım", () => {
    let eventId: string;

    it("yalnız yönetim etkinlik oluşturur; hazır etkinlik şablona ait olmalı", async () => {
      const base = { p_guild_id: guildId, p_event_id: null, p_title: "Cuma CSW", p_type: "pvp", p_starts_at: inHours(24) };
      expect((await rpcError(member, "save_event", base)).message).toMatch(/yetkin yok/);
      expect((await rpcError(leader, "save_event", { ...base, p_preset_key: "meley" })).hint).toBe("presetKey");
      expect((await rpcError(leader, "save_event", { ...base, p_min_level: 90 })).hint).toBe("minLevel");
      eventId = await rpc<string>(leader, "save_event", {
        ...base,
        p_preset_key: "csw",
        p_duration_minutes: 60,
        p_min_level: 75,
        p_capacity: 2,
      });
      const { data } = await member.client.from("events").select("ends_at, starts_at").eq("id", eventId).single();
      expect(new Date(data!.ends_at).getTime() - new Date(data!.starts_at).getTime()).toBe(3_600_000);
    });

    it("level ve kontenjan kuralı; Belki her zaman serbest", async () => {
      // Üyenin ana karakteri 71 level → 75 şartını geçemez.
      expect((await rpcError(member, "set_attendance", { p_event_id: eventId, p_status: "going" })).message).toMatch(/en az 75/);
      await rpc(member, "set_attendance", { p_event_id: eventId, p_status: "maybe" });
      await rpc(leader, "set_attendance", { p_event_id: eventId, p_status: "going" });

      // Alt karakterle (80 level) katılabilir.
      const mid = await myMemberId(member, guildId);
      const alt = await rpc<string>(member, "save_character", { p_member_id: mid, p_character_id: null, p_name: "GolgeOkcu", p_class_id: ko.classId("rogue-archer"), p_level: 80 });
      await rpc(member, "set_attendance", { p_event_id: eventId, p_status: "going", p_character_id: alt });

      const third = await signUp("Ucuncu");
      await rpc(third, "accept_invite", { p_code: await rpc<string>(leader, "create_invite", { p_guild_id: guildId }) });
      expect((await rpcError(third, "set_attendance", { p_event_id: eventId, p_status: "going" })).message).toMatch(/Kontenjan dolu/);

      const { data } = await member.client.from("event_overview").select("going_count, maybe_count, my_status").eq("id", eventId).single();
      expect(data).toEqual({ going_count: 2, maybe_count: 0, my_status: "going" });
      const { data: att } = await leader.client.from("event_attendances").select("character_id").eq("event_id", eventId).eq("member_id", mid).single();
      expect(att?.character_id).toBe(alt);
    });

    it("başkasının karakteriyle katılınamaz; iptal edilen etkinliğe yanıt verilemez", async () => {
      const { data: c } = await leader.client.from("characters").select("id").eq("name", "KaraSovalye").single();
      expect((await rpcError(member, "set_attendance", { p_event_id: eventId, p_status: "maybe", p_character_id: c!.id })).hint).toBe("characterId");
      await rpc(leader, "set_event_status", { p_event_id: eventId, p_status: "cancelled" });
      expect((await rpcError(member, "set_attendance", { p_event_id: eventId, p_status: "declined" })).message).toMatch(/iptal/);
      await rpc(leader, "set_event_status", { p_event_id: eventId, p_status: "scheduled" });
    });

    it("başka loncanın etkinliğine yanıt verilemez", async () => {
      expect((await rpcError(outsider, "set_attendance", { p_event_id: eventId, p_status: "going" })).message).toMatch(/erişimin yok/);
    });
  });

  describe("hesapsız üyeler", () => {
    it("lider ekler, adına karakter ve katılım girer; davetle sahiplenilir", async () => {
      expect((await rpcError(member, "add_placeholder_member", { p_guild_id: guildId, p_display_name: "Ahmet" })).message).toMatch(/yetkin yok/);
      const pid = await rpc<string>(leader, "add_placeholder_member", { p_guild_id: guildId, p_display_name: "Ahmet" });
      await rpc(leader, "save_character", { p_member_id: pid, p_character_id: null, p_name: "AhmetKO", p_class_id: ko.classId("mage"), p_level: 60 });
      expect((await rpcError(leader, "change_member_role", { p_member_id: pid, p_role: "officer" })).message).toMatch(/hesabı olmayan/i);

      const eventId = await rpc<string>(leader, "save_event", { p_guild_id: guildId, p_event_id: null, p_title: "Boss gecesi", p_type: "boss", p_starts_at: inHours(48) });
      await rpc(leader, "set_attendance", { p_event_id: eventId, p_status: "going", p_member_id: pid });
      // Normal üye başkası adına işaretleyemez.
      expect((await rpcError(member, "set_attendance", { p_event_id: eventId, p_status: "declined", p_member_id: pid })).message).toMatch(/hesabı olmayan/);

      const code = await rpc<string>(leader, "create_invite", { p_guild_id: guildId, p_member_id: pid });
      const ahmet = await signUp("Ahmet Gercek");
      const [preview] = await rpc<{ placeholder_name: string }[]>(ahmet, "get_invite", { p_code: code });
      expect(preview?.placeholder_name).toBe("Ahmet");
      await rpc(ahmet, "accept_invite", { p_code: code });

      const { data } = await ahmet.client.from("member_overview").select("id, name, is_placeholder, main_character_name, is_me").eq("id", pid).single();
      expect(data).toEqual({ id: pid, name: "Ahmet Gercek", is_placeholder: false, main_character_name: "AhmetKO", is_me: true });
      const { data: ev } = await ahmet.client.from("event_overview").select("my_status").eq("id", eventId).single();
      expect(ev?.my_status).toBe("going");
      // Sahiplenme daveti tek kullanımlık.
      expect((await rpcError(outsider, "accept_invite", { p_code: code })).message).toMatch(/kullanım hakkı/);
    });
  });

  describe("roller ve ayrılma", () => {
    it("lider devretmeden ayrılamaz; devir sonrası eski lider yardımcı olur", async () => {
      const leaderMid = await myMemberId(leader, guildId);
      const memberMid = await myMemberId(member, guildId);
      expect((await rpcError(leader, "remove_member", { p_member_id: leaderMid })).message).toMatch(/devretmelisin/);
      expect((await rpcError(member, "remove_member", { p_member_id: leaderMid })).message).toMatch(/yetkin yok/);

      await rpc(leader, "transfer_leadership", { p_member_id: memberMid });
      const { data } = await leader.client.from("guild_members").select("id, role").in("id", [leaderMid, memberMid]);
      expect(Object.fromEntries(data!.map((m) => [m.id, m.role]))).toEqual({ [leaderMid]: "officer", [memberMid]: "leader" });

      await rpc(leader, "remove_member", { p_member_id: leaderMid });
      const { data: gone } = await leader.client.from("guilds").select("id").eq("id", guildId);
      expect(gone).toEqual([]);
    });
  });
});

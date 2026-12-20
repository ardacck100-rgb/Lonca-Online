import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, MAX_SCHEDULED, planNewEventNotices, planReminders, type PlannableEvent } from "@/features/notifications/plan";
import { isNewer, parseVersion } from "@/features/updates/version";

const now = new Date("2026-12-21T12:00:00Z");
const guilds = { g1: { name: "Ölümsüzler", timezone: "Europe/Istanbul" } };

function ev(over: Partial<PlannableEvent> & { id: string }): PlannableEvent {
  return {
    guild_id: "g1",
    title: "CSW",
    starts_at: "2026-12-21T18:00:00Z", // 21:00 İstanbul
    status: "scheduled",
    my_status: null,
    created_by: "other",
    created_at: "2026-12-20T10:00:00Z",
    ...over,
  };
}

describe("hatırlatma planı", () => {
  it("başlangıçtan önce, lonca saatiyle ve etkinliğe giden bağlantıyla", () => {
    const [n] = planReminders([ev({ id: "e1", my_status: "going" })], guilds, DEFAULT_SETTINGS, now);
    expect(n).toMatchObject({
      identifier: "reminder:e1",
      title: "CSW 30 dakika sonra",
      body: "Ölümsüzler · 21:00",
      url: "/lonca/g1/etkinlik/e1",
    });
    expect(n!.date!.toISOString()).toBe("2026-12-21T17:30:00.000Z");
  });

  it("Yokum, iptal ve geçmiş hatırlatma atlanır; yanıtsızlar ayara bağlı", () => {
    const events = [
      ev({ id: "declined", my_status: "declined" }),
      ev({ id: "cancelled", status: "cancelled" }),
      ev({ id: "soon", starts_at: "2026-12-21T12:10:00Z" }), // hatırlatma zamanı geçmiş
      ev({ id: "open" }),
      ev({ id: "maybe", my_status: "maybe" }),
    ];
    expect(planReminders(events, guilds, DEFAULT_SETTINGS, now).map((n) => n.identifier)).toEqual(["reminder:open", "reminder:maybe"]);
    const mineOnly = { ...DEFAULT_SETTINGS, includeUnanswered: false };
    expect(planReminders(events, guilds, mineOnly, now).map((n) => n.identifier)).toEqual(["reminder:maybe"]);
    expect(planReminders(events, guilds, { ...DEFAULT_SETTINGS, reminders: false }, now)).toEqual([]);
  });

  it("saat cinsinden süre ve sınır", () => {
    const [n] = planReminders([ev({ id: "e1" })], guilds, { ...DEFAULT_SETTINGS, minutesBefore: 120 }, now);
    expect(n!.title).toBe("CSW 2 saat sonra");
    expect(n!.body).toContain("Henüz yanıt vermedin");
    const many = Array.from({ length: 60 }, (_, i) => ev({ id: `e${i}`, starts_at: new Date(now.getTime() + (i + 2) * 3_600_000).toISOString() }));
    expect(planReminders(many, guilds, DEFAULT_SETTINGS, now)).toHaveLength(MAX_SCHEDULED);
  });
});

describe("yeni etkinlik bildirimi", () => {
  const events = [ev({ id: "old" }), ev({ id: "new" }), ev({ id: "mine", created_by: "me" })];

  it("ilk çalıştırmada bildirim yok, sonra sadece başkasının eklediği yeniler", () => {
    expect(planNewEventNotices(events, guilds, null, "me", DEFAULT_SETTINGS, now)).toEqual([]);
    const notices = planNewEventNotices(events, guilds, new Set(["old"]), "me", DEFAULT_SETTINGS, now);
    expect(notices.map((n) => n.identifier)).toEqual(["new:new"]);
    expect(notices[0]).toMatchObject({ title: "Yeni etkinlik: CSW", date: null });
    expect(planNewEventNotices(events, guilds, new Set(["old"]), "me", { ...DEFAULT_SETTINGS, newEvents: false }, now)).toEqual([]);
  });
});

describe("sürüm karşılaştırma", () => {
  it("etiketleri sayısal karşılaştırır", () => {
    expect(parseVersion("v0.2.10")).toEqual([0, 2, 10]);
    expect(parseVersion("1.3")).toEqual([1, 3, 0]);
    expect(parseVersion("son")).toBeNull();
    expect(isNewer("v0.2.10", "0.2.9")).toBe(true);
    expect(isNewer("v0.2.0", "0.2.0")).toBe(false);
    expect(isNewer("v0.1.9", "0.2.0")).toBe(false);
    expect(isNewer("v1.0.0", "0.99.99")).toBe(true);
    expect(isNewer("taslak", "0.1.0")).toBe(false);
  });
});

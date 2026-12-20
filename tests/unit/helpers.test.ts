import { describe, expect, it } from "vitest";
import { attendanceProblem } from "@/features/events/rules";
import { eventSchema } from "@/features/events/schemas";
import { randomCode, slugify } from "@/features/guilds/slug";
import { inviteProblem } from "@/features/invites/rules";
import { dayKey, utcToZonedInput, zonedInputToUtc } from "@/lib/datetime";
import { safeRedirectPath } from "@/lib/redirect";

describe("slugify", () => {
  it("Türkçe karakterleri dönüştürür", () => {
    expect(slugify("Ölümsüz Şövalyeler")).toBe("olumsuz-sovalyeler");
    expect(slugify("  İSTANBUL ÇAĞI!! ")).toBe("istanbul-cagi");
    expect(slugify("💀💀")).toBe("lonca");
  });
  it("rastgele kod okunur alfabeden", () => {
    expect(randomCode(10)).toMatch(/^[a-km-np-z2-9]{10}$/);
  });
});

describe("saat dilimi", () => {
  it("İstanbul saatini UTC'ye çevirir (+3)", () => {
    expect(zonedInputToUtc("2026-12-21T21:00", "Europe/Istanbul")?.toISOString()).toBe("2026-12-21T18:00:00.000Z");
  });
  it("Berlin yaz/kış saatini doğru uygular", () => {
    expect(zonedInputToUtc("2026-07-01T20:00", "Europe/Berlin")?.toISOString()).toBe("2026-07-01T18:00:00.000Z");
    expect(zonedInputToUtc("2026-01-15T20:00", "Europe/Berlin")?.toISOString()).toBe("2026-01-15T19:00:00.000Z");
  });
  it("gidiş-dönüş tutarlı", () => {
    const d = new Date("2026-03-29T01:30:00Z");
    expect(zonedInputToUtc(utcToZonedInput(d, "Europe/Berlin"), "Europe/Berlin")?.toISOString()).toBe(d.toISOString());
  });
  it("gün anahtarı lonca saatine göre", () => {
    // UTC 22:30 = İstanbul ertesi gün 01:30
    expect(dayKey(new Date("2026-12-21T22:30:00Z"), "Europe/Istanbul")).toBe("2026-12-22");
  });
  it("geçersiz girdi null", () => {
    expect(zonedInputToUtc("yarın akşam", "Europe/Istanbul")).toBeNull();
  });
});

describe("etkinlik şeması", () => {
  const schema = eventSchema({ timeZone: "Europe/Istanbul", maxLevel: 83 });
  const valid = { title: "CSW", type: "pvp", startsAt: "2026-12-21T21:00", durationMinutes: "120", location: "", description: "", minLevel: "", capacity: "" };

  it("süreden bitiş zamanını hesaplar, boşları null yapar", () => {
    const r = schema.parse(valid);
    expect(r.startsAt.toISOString()).toBe("2026-12-21T18:00:00.000Z");
    expect(r.endsAt?.toISOString()).toBe("2026-12-21T20:00:00.000Z");
    expect(r.location).toBeNull();
    expect(r.minLevel).toBeNull();
  });
  it("hazır etkinlik anahtarı şablonda olmalı", () => {
    const withPresets = eventSchema({ timeZone: "Europe/Istanbul", maxLevel: 83, presetKeys: ["csw"] });
    expect(withPresets.parse({ ...valid, presetKey: "csw" }).presetKey).toBe("csw");
    expect(withPresets.parse({ ...valid, presetKey: "" }).presetKey).toBeNull();
    expect(withPresets.safeParse({ ...valid, presetKey: "meley" }).success).toBe(false);
  });
  it("level şablon sınırını aşamaz", () => {
    expect(schema.safeParse({ ...valid, minLevel: "90" }).success).toBe(false);
  });
});

describe("davet kuralları", () => {
  const ok = { revokedAt: null, expiresAt: null, maxUses: null, useCount: 0 };
  const now = new Date("2026-12-20T12:00:00Z");
  it("geçerli davet", () => expect(inviteProblem(ok, now)).toBeNull());
  it("iptal / süre / kullanım", () => {
    expect(inviteProblem({ ...ok, revokedAt: now }, now)).toBe("revoked");
    expect(inviteProblem({ ...ok, expiresAt: new Date("2026-12-20T11:59:00Z") }, now)).toBe("expired");
    expect(inviteProblem({ ...ok, maxUses: 3, useCount: 3 }, now)).toBe("exhausted");
  });
});

describe("katılım kuralları", () => {
  const base = { status: "going" as const, currentStatus: null, goingCount: 0, capacity: null, minLevel: null, characterLevel: 50 };
  it("kontenjan dolunca 'katılıyorum' engellenir, 'belki' serbest", () => {
    expect(attendanceProblem({ ...base, capacity: 8, goingCount: 8 })).toMatch(/Kontenjan/);
    expect(attendanceProblem({ ...base, status: "maybe", capacity: 8, goingCount: 8 })).toBeNull();
  });
  it("zaten katılan biri kontenjandan etkilenmez", () => {
    expect(attendanceProblem({ ...base, currentStatus: "going", capacity: 8, goingCount: 8 })).toBeNull();
  });
  it("minimum level", () => {
    expect(attendanceProblem({ ...base, minLevel: 60 })).toMatch(/60/);
    expect(attendanceProblem({ ...base, minLevel: 60, characterLevel: null })).toMatch(/karakter/);
    expect(attendanceProblem({ ...base, minLevel: 40 })).toBeNull();
  });
});

describe("yönlendirme güvenliği", () => {
  it("sadece site içi yolları kabul eder", () => {
    expect(safeRedirectPath("/lonca/abc")).toBe("/lonca/abc");
    expect(safeRedirectPath("//evil.com")).toBe("/loncalar");
    expect(safeRedirectPath("https://evil.com")).toBe("/loncalar");
    expect(safeRedirectPath("/\\evil.com")).toBe("/loncalar");
    expect(safeRedirectPath(undefined)).toBe("/loncalar");
  });
});

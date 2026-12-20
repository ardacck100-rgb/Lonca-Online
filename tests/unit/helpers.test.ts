import { describe, expect, it } from "vitest";
import { parseInviteCode } from "@/features/invites/parse";
import { dayKey, formatRelative, upcomingDays, utcToZonedInput, zonedInputToUtc } from "@/lib/datetime";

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
  it("gece yarısı 00 olarak okunur", () => {
    expect(utcToZonedInput(new Date("2026-12-21T21:00:00Z"), "Europe/Istanbul")).toBe("2026-12-22T00:00");
  });
  it("gün anahtarı lonca saatine göre", () => {
    expect(dayKey(new Date("2026-12-21T22:30:00Z"), "Europe/Istanbul")).toBe("2026-12-22");
  });
  it("geçersiz girdi null", () => {
    expect(zonedInputToUtc("yarın akşam", "Europe/Istanbul")).toBeNull();
  });
  it("gün seçici bugün ve yarından başlar", () => {
    const days = upcomingDays("Europe/Istanbul", 3, new Date("2026-12-21T22:30:00Z"));
    expect(days.map((d) => d.key)).toEqual(["2026-12-22", "2026-12-23", "2026-12-24"]);
    expect(days.slice(0, 2).map((d) => d.label)).toEqual(["Bugün", "Yarın"]);
  });
  it("göreli zaman Türkçe", () => {
    const now = new Date("2026-12-21T12:00:00Z");
    expect(formatRelative(new Date("2026-12-21T15:00:00Z"), now)).toBe("3 saat sonra");
    expect(formatRelative(new Date("2026-12-22T12:00:00Z"), now)).toBe("yarın");
    expect(formatRelative(new Date("2026-12-18T12:00:00Z"), now)).toBe("3 gün önce");
  });
});

describe("davet kodu ayrıştırma", () => {
  it("kodu, bağlantıyı ya da paylaşım metnini kabul eder", () => {
    expect(parseInviteCode("K7M2 PQ9A")).toBe("k7m2pq9a");
    expect(parseInviteCode("lonca://davet/k7m2pq9a")).toBe("k7m2pq9a");
    expect(parseInviteCode('X loncasına katıl! ... bu kodu gir: K7M2PQ9A\nlonca://davet/k7m2pq9a')).toBe("k7m2pq9a");
    expect(parseInviteCode("Kod: ABCDEFGH")).toBe("abcdefgh");
    expect(parseInviteCode("https://x.github.io/Lonca-Online/davet/?k=k7m2pq9a")).toBe("k7m2pq9a");
    expect(parseInviteCode('X loncasına katıl! Bağlantıya dokun: https://x.github.io/Lonca-Online/davet/?k=k7m2pq9a\nAçılmazsa ... bu kodu gir: K7M2PQ9A')).toBe("k7m2pq9a");
  });
});

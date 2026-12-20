import { describe, expect, it } from "vitest";
import { validateTemplate, type GameTemplateDefinition } from "@/features/games/define";
import { formatAttribute, type MemberFieldDefinition } from "@/features/games/member-fields";
import { builtinTemplates } from "@/features/games/templates";

const base: GameTemplateDefinition = {
  key: "test-game",
  name: "Test",
  minLevel: 1,
  maxLevel: 10,
  partySize: 5,
  classes: [{ key: "tank", name: "Tank", archetype: "tank" }],
};

describe("oyun şablonları", () => {
  it("hazır şablonların hepsi geçerli ve anahtarları benzersiz", () => {
    for (const t of builtinTemplates) expect(validateTemplate(t)).toEqual([]);
    const keys = builtinTemplates.map((t) => t.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("hazır etkinlikleri doğrular", () => {
    const errors = validateTemplate({
      ...base,
      eventPresets: [
        { key: "csw", name: "CSW", type: "pvp" },
        { key: "csw", name: "Tekrar", type: "pvp" },
        { key: "boss", name: "Boss", type: "boss", minLevel: 99 },
      ],
    });
    expect(errors).toEqual(
      expect.arrayContaining([expect.stringContaining("tekrarlanan etkinlik"), expect.stringContaining("şablon aralığı dışında")]),
    );
  });

  it("her oyunun kendi etkinlik listesi var", () => {
    for (const key of ["knight-online", "rise-online", "metin2"]) {
      expect(builtinTemplates.find((t) => t.key === key)?.eventPresets?.length).toBeGreaterThan(3);
    }
  });

  it("hatalı şablonu yakalar", () => {
    const errors = validateTemplate({
      ...base,
      key: "Kötü Anahtar",
      minLevel: 20,
      classes: [base.classes[0]!, base.classes[0]!],
    });
    expect(errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining("geçersiz şablon anahtarı"),
        expect.stringContaining("maxLevel"),
        expect.stringContaining("tekrarlanan sınıf"),
      ]),
    );
  });
});

describe("ek karakter alanları", () => {
  const nation: MemberFieldDefinition = {
    key: "nation",
    label: "Irk",
    type: "select",
    options: [{ value: "karus", label: "Karus" }],
  };
  it("seçim değerini etikete çevirir", () => {
    expect(formatAttribute(nation, "karus")).toBe("Karus");
    expect(formatAttribute(nation, undefined)).toBeNull();
    expect(formatAttribute({ key: "c", label: "Şampiyon", type: "number" }, 12)).toBe("12");
  });
});

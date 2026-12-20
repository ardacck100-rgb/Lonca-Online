import { describe, expect, it } from "vitest";
import { validateTemplate, type GameTemplateDefinition } from "@/features/games/define";
import { buildAttributesSchema } from "@/features/games/member-fields";
import { builtinTemplates } from "@/features/games/templates";
import { characterSchema } from "@/features/members/schemas";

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
  const schema = buildAttributesSchema([
    { key: "nation", label: "Irk", type: "select", required: true, options: [{ value: "karus", label: "Karus" }] },
    { key: "note", label: "Not", type: "text", maxLength: 5 },
    { key: "rank", label: "Rütbe", type: "number", min: 1, max: 3 },
  ]);

  it("geçerli değerleri temizleyip döndürür, tanımsız anahtarları atar", () => {
    const r = schema.parse({ nation: "karus", note: " ab ", rank: "2", hacker: "x" });
    expect(r).toEqual({ nation: "karus", note: "ab", rank: 2 });
  });

  it("zorunlu, seçenek dışı ve aralık dışı değerleri reddeder", () => {
    const r = schema.safeParse({ nation: "", note: "çok uzun not", rank: "9" });
    expect(r.success).toBe(false);
    const paths = r.error!.issues.map((i) => i.path.join("."));
    expect(paths).toEqual(["nation", "note", "rank"]);
    expect(schema.safeParse({ nation: "el-morad" }).success).toBe(false);
  });
});

describe("karakter şeması", () => {
  const schema = characterSchema({ minLevel: 1, maxLevel: 83, classIds: ["c1"], memberFields: [] });

  it("level'ı şablon aralığıyla sınırlar", () => {
    expect(schema.safeParse({ name: "Arda", classId: "c1", level: "83", attributes: {} }).success).toBe(true);
    expect(schema.safeParse({ name: "Arda", classId: "c1", level: "84", attributes: {} }).success).toBe(false);
    expect(schema.safeParse({ name: "Arda", classId: "c1", level: "0", attributes: {} }).success).toBe(false);
  });

  it("başka şablonun sınıfını kabul etmez", () => {
    expect(schema.safeParse({ name: "Arda", classId: "baska", level: "10", attributes: {} }).success).toBe(false);
  });
});

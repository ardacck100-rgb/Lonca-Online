import { z } from "zod";
import { buildAttributesSchema, type MemberFieldDefinition } from "@/features/games/member-fields";

export const MAX_CHARACTERS_PER_MEMBER = 10;

type TemplateRules = {
  minLevel: number;
  maxLevel: number;
  classIds: string[];
  memberFields: MemberFieldDefinition[];
};

/** Karakter şeması oyun şablonundan üretilir: level aralığı ve sınıflar oyuna göre değişir. */
export function characterSchema(t: TemplateRules) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(2, "Oyun içi isim en az 2 karakter olmalı")
      .max(24, "Oyun içi isim en fazla 24 karakter olabilir"),
    classId: z.string().refine((id) => t.classIds.includes(id), "Bir sınıf seçin"),
    level: z.coerce
      .number({ message: "Level sayı olmalı" })
      .int("Level tam sayı olmalı")
      .min(t.minLevel, `Level en az ${t.minLevel} olmalı`)
      .max(t.maxLevel, `Level en fazla ${t.maxLevel} olabilir`),
    attributes: buildAttributesSchema(t.memberFields),
  });
}

/** FormData'daki `attr.<key>` alanlarını attributes nesnesine toplar. */
export function readCharacterForm(formData: FormData) {
  const attributes: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("attr.") && typeof value === "string") attributes[key.slice(5)] = value;
  }
  return {
    name: formData.get("name"),
    classId: formData.get("classId"),
    level: formData.get("level"),
    attributes,
  };
}

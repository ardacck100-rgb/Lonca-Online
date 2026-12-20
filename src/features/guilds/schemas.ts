import { z } from "zod";

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} en fazla ${max} karakter olabilir`)
    .transform((v) => v || null);

export const createGuildSchema = z.object({
  name: z.string().trim().min(3, "Lonca adı en az 3 karakter olmalı").max(48, "Lonca adı en fazla 48 karakter olabilir"),
  gameTemplateKey: z.string().min(1, "Bir oyun seçin"),
  serverName: optionalText(32, "Sunucu adı"),
  description: optionalText(500, "Açıklama"),
});

export const updateGuildSchema = createGuildSchema.omit({ gameTemplateKey: true }).extend({
  timezone: z.string().refine(isValidTimezone, "Geçersiz saat dilimi"),
});

export function isValidTimezone(tz: string) {
  try {
    new Intl.DateTimeFormat("tr-TR", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

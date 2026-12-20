import { z } from "zod";
import { zonedInputToUtc } from "@/lib/datetime";
import { ATTENDANCE, EVENT_TYPES } from "./labels";

const optionalInt = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Number(v)))
    .pipe(
      z
        .number({ message: `${label} sayı olmalı` })
        .int(`${label} tam sayı olmalı`)
        .min(min, `${label} en az ${min} olmalı`)
        .max(max, `${label} en fazla ${max} olabilir`)
        .nullable(),
    );

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `En fazla ${max} karakter`)
    .transform((v) => v || null);

/**
 * Etkinlik formu. Tarih alanları lonca saat diliminde girilir ve burada UTC'ye çevrilir;
 * level alanı oyun şablonunun aralığıyla sınırlandırılır.
 */
export function eventSchema(opts: { timeZone: string; maxLevel: number; presetKeys?: string[] }) {
  const presetKeys = opts.presetKeys ?? [];
  return z
    .object({
      presetKey: z
        .string()
        .optional()
        .transform((v) => v || null)
        .refine((v) => v === null || presetKeys.includes(v), "Geçersiz etkinlik seçimi"),
      title: z.string().trim().min(3, "Başlık en az 3 karakter olmalı").max(80, "Başlık en fazla 80 karakter olabilir"),
      type: z.enum(EVENT_TYPES, { message: "Etkinlik türü seçin" }),
      startsAt: z.string().transform((v, ctx) => {
        const d = zonedInputToUtc(v, opts.timeZone);
        if (!d) ctx.addIssue({ code: "custom", message: "Başlangıç zamanı seçin" });
        return d ?? new Date(NaN);
      }),
      durationMinutes: optionalInt("Süre", 15, 24 * 60),
      location: optionalText(80),
      description: optionalText(1000),
      minLevel: optionalInt("Minimum level", 1, opts.maxLevel),
      capacity: optionalInt("Kontenjan", 1, 500),
    })
    .transform(({ durationMinutes, ...rest }) => ({
      ...rest,
      endsAt: durationMinutes ? new Date(rest.startsAt.getTime() + durationMinutes * 60_000) : null,
    }));
}

export const attendanceSchema = z.object({
  status: z.enum(ATTENDANCE),
  note: optionalText(120),
});

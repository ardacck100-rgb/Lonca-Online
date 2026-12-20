import { z } from "zod";

export const createInviteSchema = z.object({
  role: z.enum(["officer", "member"]),
  maxUses: z
    .string()
    .transform((v) => (v ? Number(v) : null))
    .pipe(z.number().int().min(1).max(500).nullable()),
  expiresInHours: z
    .string()
    .transform((v) => (v ? Number(v) : null))
    .pipe(z.number().int().min(1).max(24 * 30).nullable()),
});

import type { AttendanceStatus } from "./labels";

/**
 * "Katılıyorum" kuralları (saf fonksiyon): kontenjan ve minimum level.
 * "Belki" ve "Yokum" her zaman seçilebilir.
 */
export function attendanceProblem(input: {
  status: AttendanceStatus;
  currentStatus: AttendanceStatus | null;
  goingCount: number;
  capacity: number | null;
  minLevel: number | null;
  characterLevel: number | null;
}): string | null {
  if (input.status !== "going" || input.currentStatus === "going") return null;
  if (input.capacity !== null && input.goingCount >= input.capacity) {
    return "Kontenjan dolu. \"Belki\" olarak işaretleyebilirsin.";
  }
  if (input.minLevel !== null) {
    if (input.characterLevel === null) return "Önce karakterini eklemelisin (bu etkinlikte level şartı var).";
    if (input.characterLevel < input.minLevel) return `Bu etkinlik için en az ${input.minLevel} level gerekli.`;
  }
  return null;
}

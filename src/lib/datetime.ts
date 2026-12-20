/**
 * Saat dilimi yardımcıları (kütüphanesiz, Intl tabanlı). Veritabanında her zaman UTC tutulur;
 * kullanıcıya loncanın saat dilimiyle gösterilir ve formdan o dilimde okunur.
 */

const LOCALE = "tr-TR";

const PARTS_RE = /(\d+)\/(\d+)\/(\d+),?\s+(\d+):(\d+):(\d+)/;

/**
 * Bir anın, verilen saat dilimindeki takvim parçaları. formatToParts yerine metni ayrıştırır:
 * Android'deki Hermes motorunda da aynı şekilde çalışır.
 */
function partsInZone(date: Date, timeZone: string) {
  const text = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
  const m = PARTS_RE.exec(text);
  if (!m) throw new Error(`Tarih ayrıştırılamadı: ${text}`);
  const [, month, day, year, hour, minute, second] = m.map(Number) as number[];
  return { year: year!, month: month!, day: day!, hour: hour! % 24, minute: minute!, second: second! };
}

/** Verilen anda, saat diliminin UTC'den farkı (ms). İstanbul için +3 saat. */
export function zoneOffsetMs(date: Date, timeZone: string): number {
  const p = partsInZone(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

const LOCAL_INPUT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** "2026-12-21T21:00" biçimindeki değeri ("2026-12-21T21:00") lonca saatine göre UTC'ye çevirir. */
export function zonedInputToUtc(value: string, timeZone: string): Date | null {
  const m = LOCAL_INPUT.exec(value);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number) as [number, number, number, number, number, number];
  const naive = Date.UTC(y, mo - 1, d, h, mi);
  // İki geçiş: yaz saati sınırında ilk tahmin yanlış ofseti kullanabilir.
  let utc = naive - zoneOffsetMs(new Date(naive), timeZone);
  utc = naive - zoneOffsetMs(new Date(utc), timeZone);
  const result = new Date(utc);
  return Number.isNaN(result.getTime()) ? null : result;
}

/** UTC anı, lonca saatinde "YYYY-MM-DDTHH:MM" değerine çevirir (düzenleme formu için). */
export function utcToZonedInput(date: Date, timeZone: string): string {
  const p = partsInZone(date, timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

/** Gruplama anahtarı: lonca saatine göre gün ("2026-12-21"). */
export function dayKey(date: Date, timeZone: string): string {
  return utcToZonedInput(date, timeZone).slice(0, 10);
}

export function formatDayHeading(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZone, weekday: "long", day: "numeric", month: "long" }).format(date);
}

export function formatTime(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZone, hour: "2-digit", minute: "2-digit" }).format(date);
}

export function formatDateTime(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/** "3 saat sonra", "2 gün önce" (Hermes'te Intl.RelativeTimeFormat olmadığı için elle). */
export function formatRelative(date: Date, now: Date = new Date()): string {
  const diff = date.getTime() - now.getTime();
  const abs = Math.abs(diff);
  const minute = 60_000, hour = 60 * minute, day = 24 * hour;
  let text: string;
  if (abs < minute) return "şimdi";
  if (abs < hour) text = `${Math.round(abs / minute)} dakika`;
  else if (abs < day) text = `${Math.round(abs / hour)} saat`;
  else {
    const days = Math.round(abs / day);
    if (days === 1) return diff > 0 ? "yarın" : "dün";
    text = `${days} gün`;
  }
  return diff > 0 ? `${text} sonra` : `${text} önce`;
}

/** Lonca saatine göre bugünden başlayan n gün: { key: "2026-12-21", label: "Bugün" | "Yarın" | "Cmt 26 Ara" }. */
export function upcomingDays(timeZone: string, n: number, now: Date = new Date()) {
  const today = dayKey(now, timeZone);
  const base = Date.parse(`${today}T12:00:00Z`);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(base + i * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    const label =
      i === 0
        ? "Bugün"
        : i === 1
          ? "Yarın"
          : `${new Intl.DateTimeFormat(LOCALE, { timeZone: "UTC", weekday: "short" }).format(d)} ${new Intl.DateTimeFormat(LOCALE, { timeZone: "UTC", day: "numeric", month: "short" }).format(d)}`;
    return { key, label };
  });
}

export const COMMON_TIMEZONES = [
  "Europe/Istanbul",
  "Europe/Berlin",
  "Europe/London",
  "Europe/Amsterdam",
  "Asia/Baku",
  "UTC",
];

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

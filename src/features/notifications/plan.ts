/**
 * Bildirim planlama — saf fonksiyonlar (birim testli). Sunucu yok: telefon, bildiği yaklaşan
 * etkinlikler için yerel hatırlatma kurar; arka plan görevi listeyi düzenli tazeler.
 */
import { formatDateTime, formatTime } from "@/lib/datetime";

export type NotifySettings = {
  /** Hatırlatmalar açık mı. */
  reminders: boolean;
  /** Başlangıçtan kaç dakika önce. */
  minutesBefore: number;
  /** "Yokum" demediğim her etkinlik (false: sadece Katılıyorum/Belki dediklerim). */
  includeUnanswered: boolean;
  /** Loncaya yeni etkinlik eklenince haber ver. */
  newEvents: boolean;
};

export const DEFAULT_SETTINGS: NotifySettings = {
  reminders: true,
  minutesBefore: 30,
  includeUnanswered: true,
  newEvents: true,
};

export const REMINDER_OPTIONS = [10, 15, 30, 60, 120] as const;

export type PlannableEvent = {
  id: string;
  guild_id: string;
  title: string;
  starts_at: string;
  status: string;
  my_status: string | null;
  created_by: string | null;
  created_at: string;
};

export type GuildInfo = { name: string; timezone: string };

export type PlannedNotification = {
  identifier: string;
  title: string;
  body: string;
  url: string;
  /** null: hemen göster. */
  date: Date | null;
};

/** Android'in zamanlanmış bildirim sınırının altında kal. */
export const MAX_SCHEDULED = 40;

export function eventUrl(e: Pick<PlannableEvent, "id" | "guild_id">) {
  return `/lonca/${e.guild_id}/etkinlik/${e.id}`;
}

function minutesLabel(m: number) {
  return m >= 60 && m % 60 === 0 ? `${m / 60} saat` : `${m} dakika`;
}

export function planReminders(
  events: PlannableEvent[],
  guilds: Record<string, GuildInfo>,
  settings: NotifySettings,
  now: Date = new Date(),
): PlannedNotification[] {
  if (!settings.reminders) return [];
  const lead = settings.minutesBefore * 60_000;
  return events
    .filter((e) => e.status === "scheduled" && e.my_status !== "declined")
    .filter((e) => settings.includeUnanswered || e.my_status === "going" || e.my_status === "maybe")
    .map((e) => ({ e, at: new Date(new Date(e.starts_at).getTime() - lead) }))
    .filter(({ at }) => at.getTime() > now.getTime())
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_SCHEDULED)
    .map(({ e, at }) => {
      const g = guilds[e.guild_id];
      const tz = g?.timezone ?? "Europe/Istanbul";
      const answer = e.my_status ? "" : " · Henüz yanıt vermedin";
      return {
        identifier: `reminder:${e.id}`,
        title: `${e.title} ${minutesLabel(settings.minutesBefore)} sonra`,
        body: `${g?.name ?? "Lonca"} · ${formatTime(new Date(e.starts_at), tz)}${answer}`,
        url: eventUrl(e),
        date: at,
      };
    });
}

/**
 * Daha önce görülmemiş, başkasının eklediği, henüz başlamamış etkinlikler için "Yeni etkinlik".
 * İlk çalıştırmada (seen boş) hiçbir şey bildirilmez; sadece liste öğrenilir.
 */
export function planNewEventNotices(
  events: PlannableEvent[],
  guilds: Record<string, GuildInfo>,
  seen: Set<string> | null,
  myUserId: string,
  settings: NotifySettings,
  now: Date = new Date(),
): PlannedNotification[] {
  if (!settings.newEvents || !seen) return [];
  return events
    .filter((e) => !seen.has(e.id) && e.created_by !== myUserId && e.status === "scheduled")
    .filter((e) => new Date(e.starts_at).getTime() > now.getTime())
    .slice(0, 5)
    .map((e) => {
      const g = guilds[e.guild_id];
      return {
        identifier: `new:${e.id}`,
        title: `Yeni etkinlik: ${e.title}`,
        body: `${g?.name ?? "Lonca"} · ${formatDateTime(new Date(e.starts_at), g?.timezone ?? "Europe/Istanbul")}`,
        url: eventUrl(e),
        date: null,
      };
    });
}

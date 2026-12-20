import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { Platform } from "react-native";
import { supabase } from "@/lib/supabase";
import { planNewEventNotices, planReminders, type GuildInfo, type PlannableEvent, type PlannedNotification } from "./plan";
import { loadSeen, loadSettings, saveSeen } from "./settings";

export const CHANNEL_ID = "etkinlikler";
const HORIZON_DAYS = 14;

export const notificationsSupported = Platform.OS === "android" || Platform.OS === "ios";

export async function ensureChannel() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Etkinlikler",
    description: "Etkinlik hatırlatmaları ve yeni etkinlikler",
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 200, 120, 200],
    lightColor: "#F0B43C",
  });
}

export async function hasPermission(): Promise<boolean> {
  if (!notificationsSupported) return false;
  const p = await Notifications.getPermissionsAsync();
  return p.granted;
}

/** Android 13+ izin penceresini gösterir (kanal önce oluşturulmalı). */
export async function requestPermission(): Promise<boolean> {
  if (!notificationsSupported) return false;
  await ensureChannel();
  const p = await Notifications.requestPermissionsAsync();
  return p.granted;
}

/** Çıkışta ve hesap silinince: bu telefondaki tüm zamanlanmış bildirimleri kaldır. */
export async function clearNotifications() {
  if (notificationsSupported) await Notifications.cancelAllScheduledNotificationsAsync().catch(() => undefined);
}

let running: Promise<void> | null = null;

/**
 * Yaklaşan etkinlikleri çeker, hatırlatmaları yeniden kurar ve yeni etkinlikleri bildirir.
 * Uygulama açılınca, öne gelince, katılım/etkinlik değişince ve arka plan görevinde çağrılır.
 * Aynı anda tek kopya çalışır. Hatalar yutulur: bildirim, uygulamanın asıl işini bozmamalı.
 */
export function syncNotifications(): Promise<void> {
  if (!notificationsSupported) return Promise.resolve();
  running ??= doSync()
    .catch(() => undefined)
    .finally(() => {
      running = null;
    });
  return running;
}

async function doSync() {
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth.session?.user.id;
  if (!userId) {
    await Notifications.cancelAllScheduledNotificationsAsync();
    return;
  }
  if (!(await hasPermission())) return;
  await ensureChannel();

  const now = new Date();
  const until = new Date(now.getTime() + HORIZON_DAYS * 86_400_000);
  const [guildsRes, eventsRes, settings, seen] = await Promise.all([
    supabase.from("my_guilds").select("id, name, timezone"),
    supabase
      .from("event_overview")
      .select("id, guild_id, title, starts_at, status, my_status, created_by, created_at")
      .gte("starts_at", now.toISOString())
      .lte("starts_at", until.toISOString())
      .order("starts_at")
      .limit(200),
    loadSettings(),
    loadSeen(userId),
  ]);
  if (guildsRes.error || eventsRes.error) return;

  const guilds: Record<string, GuildInfo> = {};
  for (const g of guildsRes.data) if (g.id) guilds[g.id] = { name: g.name ?? "Lonca", timezone: g.timezone ?? "Europe/Istanbul" };
  const events = eventsRes.data.filter((e) => e.id && e.guild_id && e.title && e.starts_at) as PlannableEvent[];

  // Hatırlatmaları baştan kur: iptal, saat değişikliği ve "Yokum" kendiliğinden yansır.
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const n of planReminders(events, guilds, settings, now)) await present(n);

  for (const n of planNewEventNotices(events, guilds, seen, userId, settings, now)) await present(n);
  await saveSeen(userId, [...(seen ?? []), ...events.map((e) => e.id).filter((id) => !seen?.has(id))]);
}

async function present(n: PlannedNotification) {
  await Notifications.scheduleNotificationAsync({
    identifier: n.identifier,
    content: { title: n.title, body: n.body, data: { url: n.url }, sound: "default" },
    trigger: n.date
      ? { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.date, channelId: CHANNEL_ID }
      : { channelId: CHANNEL_ID },
  });
}

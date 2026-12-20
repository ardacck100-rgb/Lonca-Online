import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_SETTINGS, type NotifySettings } from "./plan";

const SETTINGS_KEY = "lonca.notify.settings";
const SEEN_KEY = "lonca.notify.seen";

export async function loadSettings(): Promise<NotifySettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<NotifySettings>) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(s: NotifySettings) {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

/** Görülen etkinlikler kullanıcıya göre tutulur (aynı telefonda hesap değişebilir). */
export async function loadSeen(userId: string): Promise<Set<string> | null> {
  const raw = await AsyncStorage.getItem(`${SEEN_KEY}:${userId}`);
  return raw ? new Set(JSON.parse(raw) as string[]) : null;
}

export async function saveSeen(userId: string, ids: string[]) {
  await AsyncStorage.setItem(`${SEEN_KEY}:${userId}`, JSON.stringify(ids.slice(-500)));
}

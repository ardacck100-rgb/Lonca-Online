import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/config";
import { supabase } from "@/lib/supabase";

let discordEnabled: Promise<boolean> | null = null;

/**
 * Discord sağlayıcısı Supabase'te açık mı? Supabase'in herkese açık ayar uç noktasından okunur;
 * böylece Discord'u açmak için yeni APK gerekmez, Supabase panelinden açmak yeter.
 */
function fetchDiscordEnabled(): Promise<boolean> {
  discordEnabled ??= fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } })
    .then((r) => (r.ok ? r.json() : null))
    .then((s: { external?: { discord?: boolean } } | null) => Boolean(s?.external?.discord))
    .catch(() => {
      discordEnabled = null; // ağ hatası: sonraki açılışta yeniden dene
      return false;
    });
  return discordEnabled;
}

export function useDiscordEnabled(): boolean {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let alive = true;
    void fetchDiscordEnabled().then((v) => alive && setEnabled(v));
    return () => {
      alive = false;
    };
  }, []);
  return enabled;
}

export const DISCORD_REDIRECT_PATH = "auth-callback";

/** OAuth dönüşündeki kodu oturuma çevirir. Aynı kod iki kez gelirse (tarayıcı + derin bağlantı) ikincisi yok sayılır. */
const exchanged = new Set<string>();
export async function completeOAuth(code: string): Promise<{ error: string | null }> {
  if (exchanged.has(code)) return { error: null };
  exchanged.add(code);
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  return { error: error ? "Discord girişi tamamlanamadı." : null };
}

/**
 * Discord ile giriş (Supabase OAuth, PKCE). Tarayıcı açılır, Discord onayından sonra
 * lonca://auth-callback?code=... adresine döner; kod burada oturuma çevrilir.
 * Supabase → Authentication → URL Configuration → Redirect URLs listesinde "lonca://**" olmalı.
 * Android bazen dönüşü tarayıcı oturumu yerine derin bağlantı olarak verir; o durumda
 * src/app/auth-callback.tsx aynı kodu tamamlar.
 */
export async function signInWithDiscord(): Promise<{ error: string | null }> {
  const redirectTo = Linking.createURL(DISCORD_REDIRECT_PATH);
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "discord",
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data.url) return { error: "Discord girişi başlatılamadı." };

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== "success") return { error: null }; // vazgeçildi ya da derin bağlantıyla tamamlanacak

  const { queryParams } = Linking.parse(result.url);
  const code = typeof queryParams?.code === "string" ? queryParams.code : null;
  if (!code) {
    const desc = typeof queryParams?.error_description === "string" ? queryParams.error_description : null;
    return { error: desc ? `Discord girişi reddedildi: ${desc}` : "Discord girişi tamamlanamadı." };
  }
  return completeOAuth(code);
}

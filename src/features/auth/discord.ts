import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { supabase } from "@/lib/supabase";

export const isDiscordEnabled = process.env.EXPO_PUBLIC_DISCORD_ENABLED === "true";

/**
 * Discord ile giriş (Supabase OAuth, PKCE). Tarayıcı açılır, Discord onayından sonra
 * lonca://auth-callback?code=... adresine döner; kod burada oturuma çevrilir.
 * Supabase Auth ayarlarında Redirect URL olarak "lonca://auth-callback" eklenmelidir.
 */
export async function signInWithDiscord(): Promise<{ error: string | null }> {
  const redirectTo = Linking.createURL("auth-callback");
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "discord",
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data.url) return { error: "Discord girişi başlatılamadı." };

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== "success") return { error: null }; // kullanıcı vazgeçti

  const { queryParams } = Linking.parse(result.url);
  const code = typeof queryParams?.code === "string" ? queryParams.code : null;
  if (!code) return { error: "Discord girişi tamamlanamadı." };
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  return { error: exchangeError ? "Discord girişi tamamlanamadı." : null };
}

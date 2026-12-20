import * as Linking from "expo-linking";
import { WEB_URL } from "@/lib/config";
import { supabase } from "@/lib/supabase";
import { authErrorMessage } from "./errors";

/**
 * Şifre sıfırlama bağlantısının döneceği adres. E-postadaki bağlantı önce Supabase'e, oradan
 * buraya gider. Web sayfası (web/sifre) kodu lonca://sifre-yenile?code=... ile uygulamaya taşır;
 * e-posta uygulamaları özel şemalı bağlantıları doğrudan açamadığı için arada bir web sayfası var.
 */
export function passwordResetRedirect(): string {
  return WEB_URL ? `${WEB_URL}/sifre/` : Linking.createURL("sifre-yenile");
}

export async function requestPasswordReset(email: string): Promise<{ error: string | null }> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: passwordResetRedirect() });
  return { error: error ? authErrorMessage(error) : null };
}

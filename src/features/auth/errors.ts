import type { AuthError } from "@supabase/supabase-js";

/** Supabase Auth hata kodlarını Türkçe mesaja çevirir. */
export function authErrorMessage(error: AuthError | Error): string {
  const code = "code" in error ? error.code : undefined;
  switch (code) {
    case "invalid_credentials":
      return "E-posta ya da şifre hatalı.";
    case "user_already_exists":
    case "email_exists":
      return "Bu e-posta ile zaten bir hesap var. Giriş yapmayı dene.";
    case "weak_password":
      return "Şifre çok zayıf. En az 8 karakter kullan.";
    case "email_not_confirmed":
      return "E-posta adresini henüz onaylamadın. Gelen kutunu kontrol et.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Çok fazla deneme yapıldı. Biraz bekleyip tekrar dene.";
    case "validation_failed":
    case "email_address_invalid":
      return "Geçerli bir e-posta adresi gir.";
    case "signup_disabled":
      return "Yeni kayıtlar şu an kapalı.";
  }
  if (/fetch|network/i.test(error.message)) return "Bağlantı kurulamadı. İnternetini kontrol et.";
  return "Giriş yapılamadı. Tekrar dene.";
}

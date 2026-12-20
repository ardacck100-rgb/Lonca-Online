/** Better Auth hata kodlarını Türkçe mesajlara çevirir. */
const messages: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "E-posta veya şifre hatalı.",
  USER_ALREADY_EXISTS: "Bu e-posta ile kayıtlı bir hesap zaten var.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Bu e-posta ile kayıtlı bir hesap zaten var.",
  PASSWORD_TOO_SHORT: "Şifre en az 8 karakter olmalı.",
  PASSWORD_TOO_LONG: "Şifre çok uzun.",
  INVALID_EMAIL: "Geçerli bir e-posta adresi girin.",
  TOO_MANY_REQUESTS: "Çok fazla deneme yapıldı. Biraz bekleyip tekrar deneyin.",
};

export function authErrorMessage(error: { code?: string; status?: number; message?: string } | null | undefined) {
  if (!error) return "Bir hata oluştu.";
  if (error.status === 429) return messages.TOO_MANY_REQUESTS;
  return (error.code && messages[error.code]) || "Bir hata oluştu. Lütfen tekrar deneyin.";
}

/**
 * "ABCD 1234", "lonca://davet/abcd1234", "https://…/davet/?k=abcd1234" ya da paylaşım metninin
 * tamamı → "abcd1234".
 */
export function parseInviteCode(input: string): string {
  const fromQuery = /davet\/?\?k=([a-z0-9]{6,16})/i.exec(input);
  if (fromQuery) return fromQuery[1]!.toLowerCase();
  const fromLink = /davet\/([a-z0-9]{6,16})/i.exec(input);
  if (fromLink) return fromLink[1]!.toLowerCase();
  const fromText = /kod(?:u)?\s*[:：]?\s*([a-z0-9]{6,16})/i.exec(input);
  if (fromText) return fromText[1]!.toLowerCase();
  return input.replace(/[^a-z0-9]/gi, "").toLowerCase();
}

/**
 * Paylaşılacak davet bağlantısı. WhatsApp/Discord özel şemalı (lonca://) bağlantıları
 * tıklanabilir göstermediği için https bir sayfa (web/davet) kullanılır; sayfa uygulamayı açar,
 * uygulama yüklü değilse indirme sayfasına götürür. Web adresi ayarlı değilse lonca:// döner.
 */
export function inviteLink(code: string, webUrl: string): string {
  return webUrl ? `${webUrl}/davet/?k=${code}` : `lonca://davet/${code}`;
}

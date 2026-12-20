const TR_MAP: Record<string, string> = { ç: "c", ğ: "g", ı: "i", İ: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };

/** "Ölümsüz Şövalyeler" → "olumsuz-sovalyeler". URL'de okunur, Türkçe karakter güvenli. */
export function slugify(input: string): string {
  const s = input
    .replace(/[çğıİöşüâîû]/gi, (ch) => TR_MAP[ch] ?? TR_MAP[ch.toLowerCase()] ?? ch)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return s || "lonca";
}

const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

/** Okunması kolay rastgele kod (karışan 0/o, 1/l yok). */
export function randomCode(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

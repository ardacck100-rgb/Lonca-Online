/** "ABCD 1234", "lonca://davet/abcd1234" ya da paylaşım metninin tamamı → "abcd1234". */
export function parseInviteCode(input: string): string {
  const fromLink = /davet\/([a-z0-9]{6,16})/i.exec(input);
  if (fromLink) return fromLink[1]!.toLowerCase();
  const fromText = /kod(?:u)?\s*[:：]?\s*([a-z0-9]{6,16})/i.exec(input);
  if (fromText) return fromText[1]!.toLowerCase();
  return input.replace(/[^a-z0-9]/gi, "").toLowerCase();
}

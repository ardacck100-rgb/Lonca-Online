/** Koşullu className birleştirici (clsx'in minimal hali). */
export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

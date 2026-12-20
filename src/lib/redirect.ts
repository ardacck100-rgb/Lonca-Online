/** Açık yönlendirmeyi engeller: sadece site içi mutlak yollar kabul edilir. */
export function safeRedirectPath(value: unknown, fallback = "/loncalar"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}

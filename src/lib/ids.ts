const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** URL'den gelen kimlikleri DB'ye göndermeden önce doğrular (geçersiz uuid = 404). */
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** Accepteer uitsluitend een lokale terugkeerroute, ook bij browser-normalisatie. */
export function safeReturnPath(value: unknown, fallback = "/ontdekken"): string {
  if (typeof value !== "string" || value.length > 2048 || !value.startsWith("/") || value.startsWith("//")) return fallback;
  try {
    const decoded = decodeURIComponent(value);
    if (decoded.startsWith("//") || /[\\\u0000-\u0020\u007f]/.test(decoded)) return fallback;
    const base = "https://frendie.local";
    if (new URL(value, base).origin !== base) return fallback;
    return value;
  } catch {
    return fallback;
  }
}

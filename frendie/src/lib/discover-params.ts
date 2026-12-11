import type { DiscoverFilters } from "@/server/services/plans";

/** URL-parameters ↔ filters. Gedeeld door pagina en API, zodat filters deelbaar en wisbaar zijn. */
export function parseDiscoverParams(sp: Record<string, string | string[] | undefined>): DiscoverFilters {
  const get = (k: string) => {
    const v = sp[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const radius = get("afstand");
  const when = get("wanneer");
  const page = Number(get("pagina"));
  return {
    placeId: get("plaats") || null,
    radiusKm: radius === "alle" ? null : radius && Number.isFinite(Number(radius)) ? Math.min(Math.max(Number(radius), 1), 200) : undefined,
    when: (["all", "today", "tomorrow", "weekend", "week", "date"] as const).find((w) => w === when) ?? "all",
    date: get("datum") || null,
    category: get("categorie") || null,
    onlyAvailable: get("vol") !== "ja",
    sort: get("sorteer") === "datum" ? "date" : "recommended",
    firstTimerFriendly: get("eerste") === "ja",
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}

export function hasActiveFilters(sp: Record<string, string | string[] | undefined>) {
  return ["plaats", "afstand", "wanneer", "datum", "categorie", "vol", "sorteer", "eerste"].some((k) => sp[k]);
}

"use client";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
    /** Een ontbrekende bevestiging betekent niet dat een schrijfactie is teruggedraaid. */
    public outcomeUnknown = false,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Fetch-wrapper voor de client. Geeft begrijpelijke fouten terug en stuurt bij een
 * verlopen sessie door naar inloggen (met terugkeer naar de huidige pagina).
 */
export async function api<T = unknown>(url: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, signal, ...rest } = init;
  const writes = !["GET", "HEAD", "OPTIONS"].includes((rest.method ?? "GET").toUpperCase());
  const controller = new AbortController();
  const cancel = () => controller.abort(signal?.reason);
  if (signal?.aborted) throw signal.reason ?? new DOMException("Verzoek afgebroken", "AbortError");
  signal?.addEventListener("abort", cancel, { once: true });
  let timedOut = false;
  // Een herstartende server/proxy mag een formulier niet onbeperkt laten wachten.
  // Nooit automatisch schrijfacties herhalen: de server kan ze al verwerkt hebben.
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 30_000);
  try {
    const headers = new Headers(rest.headers);
    if (json !== undefined) headers.set("Content-Type", "application/json");
    if (!headers.has("Accept")) headers.set("Accept", "application/json");
    const res = await fetch(url, {
      ...rest,
      headers,
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      credentials: "same-origin",
      cache: rest.cache ?? "no-store",
      signal: controller.signal,
    });
    if (res.status === 204) return undefined as T;
    let data;
    try { data = await res.json(); }
    catch (e) {
      if (controller.signal.aborted) throw e;
      if (res.ok) throw new ApiError(res.status, "invalid_response", "We hebben geen leesbare bevestiging ontvangen van Frendie.", undefined, writes);
      // Een proxy kan een HTML-foutpagina teruggeven. Laat geen HTML/serverdetails zien.
      data = {};
    }
    if (!res.ok) {
      const err = data?.error ?? {};
      if (res.status === 401 && typeof window !== "undefined" && !url.startsWith("/api/auth/")) {
        const next = encodeURIComponent(location.pathname + location.search);
        // Bewust een volledige herlaadbeurt: wist alle client-state na uitloggen/sessieverlies.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        location.assign(`/inloggen?verlopen=1&volgende=${next}`);
      }
      const fallback = res.status >= 500 ? "Frendie is tijdelijk niet bereikbaar. Probeer het over even opnieuw." : "Er ging iets mis. Probeer het opnieuw.";
      throw new ApiError(res.status, err.code ?? "error", err.message ?? fallback, err.fields, writes && res.status >= 500);
    }
    return data as T;
  } catch (e) {
    if (signal?.aborted) throw signal.reason ?? new DOMException("Verzoek afgebroken", "AbortError");
    if (e instanceof ApiError) throw e;
    if (timedOut) throw new ApiError(0, "timeout", "Frendie reageert nog niet. Controleer je verbinding en probeer het over even opnieuw.", undefined, writes);
    throw new ApiError(0, "network", "Geen verbinding. Controleer je internet en probeer het opnieuw.", undefined, writes);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}

/** Wis vertrouwelijke clientdata (bij uitloggen/accountverwijdering). */
export async function clearClientData() {
  try { localStorage.clear(); } catch {}
  try { sessionStorage.clear(); } catch {}
  try {
    if ("caches" in window) {
      for (const key of await caches.keys()) if (!key.startsWith("frendie-static")) await caches.delete(key);
    }
  } catch {}
}

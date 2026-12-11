/* Frendie service worker.
 * Bewust minimaal: cachet ALLEEN publieke, statische onderdelen (build-assets, iconen, offlinepagina).
 * Nooit API-antwoorden, privéchats, ontmoetingsplekken of HTML-pagina's met persoonlijke inhoud.
 */
const STATIC = "frendie-static-v3";
const OFFLINE_URL = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(STATIC).then((c) => c.addAll([OFFLINE_URL, "/icons/icon-192.png"])).then(() => self.skipWaiting()));
});

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { /* generieke melding */ }
  event.waitUntil(self.registration.showNotification("Frendie", {
    body: "Er staat een update voor je klaar. Open Frendie om die te bekijken.",
    icon: "/icons/icon-192.png", badge: "/icons/icon-192.png",
    tag: typeof data.tag === "string" ? data.tag.slice(0,100) : "frendie-update",
    data: {url: "/meldingen"},
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const url = new URL("/meldingen", self.location.origin).href;
    const windows = await self.clients.matchAll({type:"window",includeUncontrolled:true});
    const existing = windows.find(client => new URL(client.url).origin === self.location.origin);
    if(existing) { await existing.navigate(url); return existing.focus(); }
    return self.clients.openWindow(url);
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== STATIC).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // nooit cachen

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(STATIC).then((c) => c.put(req, copy)); }
        return res;
      })),
    );
    return;
  }
  if (req.mode === "navigate") {
    // Netwerk eerst; alleen bij geen verbinding de (publieke) offlinepagina.
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)));
  }
});

// Opruim-worker: de offline-functie is verwijderd. Een eerder geïnstalleerde service worker
// wordt door deze versie vervangen, wist alle caches en schrijft zichzelf uit.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) await caches.delete(key);
    await self.registration.unregister();
    for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(client.url);
  })());
});

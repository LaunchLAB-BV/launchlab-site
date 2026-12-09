// Clearwork V5 — alleen statische app-shell-assets; nooit API- of gebruikersdata cachen.
// De beveiligde V5-werkruimte werkt online; de V4-demo heeft eigen lokale offlinewachtrij.
const CACHE='cw-is-shell-v5';
const SHELL=['/','/workspace','/manifest.webmanifest','/icon.svg','/industrie-service-logo.png','/industrie-service-fleet.jpg','/clearwork-symbol.svg'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return;
  if(req.mode==='navigate'){
    const key=url.pathname.startsWith('/workspace')?'/workspace':'/';
    event.respondWith(fetch(req).then(r=>{
      if(r.ok)caches.open(CACHE).then(cache=>cache.put(key,r.clone()));
      return r;
    }).catch(async()=>await caches.match(key)||await caches.match('/')));
    return;
  }
  event.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(r=>{
    if(r.ok)caches.open(CACHE).then(cache=>cache.put(req,r.clone()));
    return r;
  })));
});

const V='cuegate-v1';
const ASSETS=['./','./index.html','./app.css','./app.js','./manifest.webmanifest','./icon.svg'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(V).then(async c=>{
    for(const a of ASSETS){ try{ await c.add(a) }catch{} }
    await self.skipWaiting();
  }));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys()
    .then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k))))
    .then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET') return;
  if(new URL(e.request.url).origin!==location.origin) return;
  e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
});

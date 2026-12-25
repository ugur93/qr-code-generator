// Keeps a copy of the app for offline use. The network comes first, so updates show at once.
const CACHE='qr-code-generator';
const FILES=['./','index.html','style.css','app.js','tr.js','qrcode.js','jsQR.js','onest-latin.woff2','onest-latin-ext.woff2','manifest.webmanifest','icon-192.png','icon-512.png'];
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)))});
addEventListener('activate',e=>e.waitUntil(clients.claim()));
addEventListener('fetch',e=>{
  if(e.request.method!='GET'||new URL(e.request.url).origin!=location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{
    if(r.ok){const copy=r.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(e.request,copy)))}
    return r;
  }).catch(async()=>await caches.match(e.request,{ignoreSearch:true})||Response.error()));
});

// Keeps a copy of the app for offline use. The network comes first and is always asked for the
// newest file, so one visit never mixes files from two versions.
const CACHE='qr-code-generator-2';
const FILES=['./','index.html','style.css','app.js','tr.js','qrcode.js','jsQR.js','onest-latin.woff2','onest-latin-ext.woff2','manifest.webmanifest','icon-192.png','icon-512.png'];
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))))});
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!=CACHE&&x.startsWith('qr-code-generator')).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(e.request.method!='GET'||url.origin!=location.origin||!url.href.startsWith(registration.scope))return;
  url.search='';
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{
    if(r.ok){const copy=r.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(url.href,copy)))}
    return r;
  }).catch(async()=>await caches.match(url.href,{ignoreSearch:true})||Response.error()));
});

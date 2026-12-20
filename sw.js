/* Service worker : l'appli marche sans réseau. */
const V="ion27-82e8e0a1c7",FILES=["./", "index.html", "fb.js", "config.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "photos/abelike.jpg", "photos/afales.jpg", "photos/anogi.jpg", "photos/arkoudi.jpg", "photos/atokos.jpg", "photos/dimosari.jpg", "photos/egremni.jpg", "photos/fiskardo.jpg", "photos/foki.jpg", "photos/gidaki.jpg", "photos/grotte.jpg", "photos/kalamos.jpg", "photos/kastos.jpg", "photos/kastosSunrise.jpg", "photos/kioni.jpg", "photos/kioniMills.jpg", "photos/ligia.jpg", "photos/meganisiPlage.jpg", "photos/melissani.jpg", "photos/phare.jpg", "photos/pk.jpg", "photos/portLeone.jpg", "photos/sarakiniko.jpg", "photos/skorpios.jpg", "photos/vassiliki.jpg", "photos/vathyIth.jpg"],FRESH=["index.html","config.js","./"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!=="ion27-fonts").map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);
  if(u.hostname==="fonts.googleapis.com"||u.hostname==="fonts.gstatic.com"){e.respondWith(caches.open("ion27-fonts").then(c=>c.match(r).then(m=>m||fetch(r).then(res=>{c.put(r,res.clone());return res}))));return}
  if(u.origin!==location.origin)return;
  const rel=u.pathname.slice(self.registration.scope.replace(location.origin,"").length)||"./";
  if(r.mode==="navigate"||FRESH.includes(rel)){
    e.respondWith(Promise.race([fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(V).then(x=>x.put(r.mode==="navigate"?"index.html":r,c))}return res}),new Promise(ok=>setTimeout(ok,3500))]).then(res=>res||caches.match(r.mode==="navigate"?"index.html":r,{ignoreSearch:true})).catch(()=>caches.match(r.mode==="navigate"?"index.html":r,{ignoreSearch:true})));return}
  e.respondWith(caches.match(r,{ignoreSearch:true}).then(m=>m||fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(V).then(x=>x.put(r,c))}return res})))});

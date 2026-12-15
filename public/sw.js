// Guarda as telas, fontes e imagens para o projetor continuar sem internet.
// Com conexão, sempre busca a versão mais nova.
const CACHE="letradigital-0.4.0";
const FILES=["/", "/styles.css", "/slides.css", "/slides.js", "/app.js", "/img/logo-branca.png", "/img/pascom.png", "/img/icons/alerta.png", "/img/icons/calendario.png", "/img/icons/casa.png", "/img/icons/confissao.png", "/img/icons/cookie.png", "/img/icons/formatura.png", "/img/icons/menino.png", "/img/icons/presepio.png", "/img/icons/vigilia.png", "/fonts/Carlito-Bold.ttf", "/fonts/Carlito-Regular.ttf", "/fonts/Gelasio.ttf", "/fonts/Inter-Bold.otf", "/fonts/Inter-BoldItalic.otf", "/fonts/Inter-Regular.otf"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=="GET"||url.origin!==location.origin||url.pathname.startsWith("/api/"))return;
  e.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const fresh=await fetch(e.request,{signal:AbortSignal.timeout(4000)});
      if(fresh.ok){await cache.put(e.request,fresh.clone());return fresh;}
      return (await cache.match(e.request))||fresh;
    }catch(err){
      const saved=(await cache.match(e.request))||(e.request.mode==="navigate"&&await cache.match("/"));
      if(saved)return saved;
      throw err;
    }
  })());
});

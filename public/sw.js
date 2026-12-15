// Guarda as telas, fontes e imagens para o projetor continuar sem internet.
// Com conexão, sempre busca a versão mais nova.
const CACHE="letradigital-0.5.1";
const FILES=["/", "/styles.css", "/slides.css", "/slides.js", "/app.js", "/img/logo-branca.png", "/img/pascom.png", "/img/ld-mark.svg", "/manifest.webmanifest", "/apple-touch-icon.png", "/favicon.ico", "/icons-pwa/icon-192.png", "/icons-pwa/icon-512.png", "/icons-pwa/icon-maskable-512.png", "/icons-pwa/favicon-16.png", "/icons-pwa/favicon-32.png", "/img/paroquia-colorida.png", "/img/igor-cabral.png", "/img/icons/ajuda.png", "/img/icons/alerta.png", "/img/icons/aliancas.png", "/img/icons/bandeirinhas.png", "/img/icons/batismo.png", "/img/icons/biblia.png", "/img/icons/calendario.png", "/img/icons/calice.png", "/img/icons/casa.png", "/img/icons/cesta.png", "/img/icons/chama.png", "/img/icons/confissao.png", "/img/icons/cookie.png", "/img/icons/coracao.png", "/img/icons/crianca.png", "/img/icons/cruz.png", "/img/icons/custodia.png", "/img/icons/documento.png", "/img/icons/estrela.png", "/img/icons/formatura.png", "/img/icons/hostia.png", "/img/icons/igreja.png", "/img/icons/local.png", "/img/icons/maos.png", "/img/icons/maria.png", "/img/icons/megafone.png", "/img/icons/menino.png", "/img/icons/microfone.png", "/img/icons/musica.png", "/img/icons/onibus.png", "/img/icons/pao.png", "/img/icons/peixe.png", "/img/icons/pessoas.png", "/img/icons/pomba.png", "/img/icons/presente.png", "/img/icons/presepio.png", "/img/icons/ramo.png", "/img/icons/refeicao.png", "/img/icons/relogio.png", "/img/icons/sino.png", "/img/icons/terco.png", "/img/icons/vela.png", "/img/icons/vigilia.png", "/fonts/Carlito-Bold.ttf", "/fonts/Carlito-Regular.ttf", "/fonts/Gelasio.ttf", "/fonts/Inter-Bold.otf", "/fonts/Inter-BoldItalic.otf", "/fonts/Inter-Regular.otf"];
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

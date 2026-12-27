// Guarda as telas, fontes e imagens para o projetor continuar sem internet.
// Com conexão, sempre busca a versão mais nova; sem conexão, usa a cópia guardada.

// ── gerado por `node dev/precache.mjs` (rode de novo ao adicionar arquivos em public/) ──
const CACHE = "letradigital-0.7.0";
const FILES = [
  "/",
  "/apple-touch-icon.png",
  "/css/slides.css",
  "/css/styles.css",
  "/favicon.ico",
  "/fonts/Carlito-Bold.ttf",
  "/fonts/Carlito-Regular.ttf",
  "/fonts/Gelasio.ttf",
  "/fonts/Inter-Bold.otf",
  "/fonts/Inter-BoldItalic.otf",
  "/fonts/Inter-Regular.otf",
  "/icons-pwa/favicon-16.png",
  "/icons-pwa/favicon-32.png",
  "/icons-pwa/icon-192.png",
  "/icons-pwa/icon-512.png",
  "/icons-pwa/icon-maskable-512.png",
  "/img/icons/ajuda.png",
  "/img/icons/alerta.png",
  "/img/icons/aliancas.png",
  "/img/icons/bandeirinhas.png",
  "/img/icons/batismo.png",
  "/img/icons/biblia.png",
  "/img/icons/calendario.png",
  "/img/icons/calice.png",
  "/img/icons/casa.png",
  "/img/icons/cesta.png",
  "/img/icons/chama.png",
  "/img/icons/confissao.png",
  "/img/icons/cookie.png",
  "/img/icons/coracao.png",
  "/img/icons/crianca.png",
  "/img/icons/cruz.png",
  "/img/icons/custodia.png",
  "/img/icons/documento.png",
  "/img/icons/estrela.png",
  "/img/icons/formatura.png",
  "/img/icons/hostia.png",
  "/img/icons/igreja.png",
  "/img/icons/local.png",
  "/img/icons/maos.png",
  "/img/icons/maria.png",
  "/img/icons/megafone.png",
  "/img/icons/menino.png",
  "/img/icons/microfone.png",
  "/img/icons/musica.png",
  "/img/icons/onibus.png",
  "/img/icons/pao.png",
  "/img/icons/peixe.png",
  "/img/icons/pessoas.png",
  "/img/icons/pomba.png",
  "/img/icons/presente.png",
  "/img/icons/presepio.png",
  "/img/icons/ramo.png",
  "/img/icons/refeicao.png",
  "/img/icons/relogio.png",
  "/img/icons/sino.png",
  "/img/icons/terco.png",
  "/img/icons/vela.png",
  "/img/icons/vigilia.png",
  "/img/igor-cabral.png",
  "/img/ld-mark.svg",
  "/img/logo-branca.png",
  "/img/paroquia-colorida.png",
  "/img/pascom.png",
  "/index.html",
  "/js/actions.js",
  "/js/api.js",
  "/js/data.js",
  "/js/economy.js",
  "/js/editor.js",
  "/js/forms.js",
  "/js/icons.js",
  "/js/keyboard.js",
  "/js/live.js",
  "/js/main.js",
  "/js/session.js",
  "/js/shared/format.js",
  "/js/shared/novena.js",
  "/js/shared/roles.js",
  "/js/shared/rules.js",
  "/js/shared/sections.js",
  "/js/slides/content.js",
  "/js/slides/deck.js",
  "/js/slides/fonts.js",
  "/js/slides/render.js",
  "/js/slides/text.js",
  "/js/state.js",
  "/js/ui.js",
  "/js/util.js",
  "/js/views/admin.js",
  "/js/views/control.js",
  "/js/views/coordination.js",
  "/js/views/editor.js",
  "/js/views/format.js",
  "/js/views/index.js",
  "/js/views/login.js",
  "/js/views/mass-list.js",
  "/js/views/ministry.js",
  "/js/views/notices.js",
  "/js/views/pascom.js",
  "/js/views/projector.js",
  "/js/views/sound.js",
  "/js/views/templates.js",
  "/js/watch.js",
  "/manifest.webmanifest"
];
// ── fim do trecho gerado ──

const NETWORK_TIMEOUT = 4000;

self.addEventListener("install", event =>
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting())));

self.addEventListener("activate", event =>
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(names.filter(name => name !== CACHE).map(name => caches.delete(name))))
      .then(() => self.clients.claim())));

self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await fetch(request, { signal: AbortSignal.timeout(NETWORK_TIMEOUT) });
      if (fresh.ok) {
        await cache.put(request, fresh.clone());
        return fresh;
      }
      return (await cache.match(request)) || fresh;
    } catch (error) {
      const saved = (await cache.match(request)) || (request.mode === "navigate" && await cache.match("/"));
      if (saved) return saved;
      throw error;
    }
  })());
});

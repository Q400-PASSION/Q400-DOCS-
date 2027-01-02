/* Garde la coquille sur l'appareil. Une nouvelle version s'installe en entier avant de remplacer l'ancienne.
   Une réponse redirigée (page de connexion, par exemple) est refusée : l'ancienne version reste alors en place. */
const V = 'q400-032085e6db', FILES = ["./", "app.css", "app.js", "manifest.webmanifest", "icone-180.png"];
const keep = async (c, f) => { const r = await fetch(new Request(f + '?' + V, { cache: 'reload', credentials: 'same-origin' })); if (!r.ok || r.redirected) throw new Error(f); await c.put(f, r); };
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => Promise.all(FILES.map((f) => keep(c, f)))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('q400-') && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then((c) => (e.request.mode === 'navigate' ? c.match('./') : c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request))));
});

const LAGER = 'probe-7', GETEILT = 'probe-geteilt';
const DATEIEN = ['./', 'config.js', 'app.js', 'paperdarko.js', 'schriften.css', 'manifest.webmanifest', 'symbol-192.png', 'symbol-512.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(LAGER).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(n => Promise.all(n.filter(x => x !== LAGER && x !== GETEILT).map(x => caches.delete(x)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  // Antworten des Unterbaus kommen von einer anderen Adresse und werden nie gemerkt
  const adresse = new URL(e.request.url);
  if (adresse.origin !== location.origin) return;
  if (e.request.method === 'POST' && adresse.pathname.endsWith('/teilen')) return e.respondWith(nimmGeteiltes(e.request));
  if (e.request.method !== 'GET') return;
  // Erst das Netz, damit neue Fassungen gleich ankommen. Ohne Netz die gemerkte Fassung.
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});

async function nimmGeteiltes(anfrage) {
  const datei = (await anfrage.formData()).get('datei');
  if (datei && datei.size) await (await caches.open(GETEILT)).put('./geteilt?kennung=' + crypto.randomUUID(), new Response(datei, { headers: { 'Content-Type': datei.type } }));
  return Response.redirect('./', 303);
}

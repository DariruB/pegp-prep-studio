/* Π.Ε.Γ.Π. Prep Studio service worker — app shell + data offline cache */
const CACHE = 'pegp-studio-v9-2026-11-en-map';
const ASSETS = [
  './', 'index.html', 'styles.css',
  'app.js', 'app-session.js', 'app-language.js', 'app-map.js', 'app-boot.js',
  'vendor/leaflet/leaflet.css', 'vendor/leaflet/leaflet.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'data/theory.json', 'data/written.json', 'data/listening.json',
  'data/speaking.json', 'data/meta.json', 'data/translations.json',
  'data/geo-map.json', 'data/greece-units.geojson', 'data/regions.json', 'data/units.json'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.includes('/api/')) return;
  if (url.pathname.includes('/audio/')) return; // streamed from the local server; not cached
  if (req.mode === 'navigate') {
    event.respondWith(caches.match('./index.html').then(r => r || fetch(req)).catch(() => caches.match('./index.html')));
    return;
  }
  event.respondWith(
    caches.match(req).then(cached => {
      if (cached) return cached;
      return fetch(req).then(resp => {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const copy = resp.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return resp;
      }).catch(() => cached);
    })
  );
});

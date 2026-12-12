/* Offline support: cache the app shell, serve it when there is no network. Data lives in IndexedDB, not here. */
const CACHE = 'nish-markets-v1';
const FILES = ['./', 'index.html', 'css/style.css', 'js/db.js', 'js/calc.js', 'js/ui.js', 'js/charts.js', 'js/store.js', 'js/tradeform.js', 'js/pages-dash.js', 'js/pages-analysis.js', 'js/pages-rules.js', 'js/pages-settings.js', 'js/io.js', 'js/main.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // never touch news API calls
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});

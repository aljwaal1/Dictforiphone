const CACHE = 'qamoosi-pwa-v19';
const PREFIX = 'qamoosi-pwa-';
const HOME = new URL('./index.html', self.registration.scope);
const JORDAN = new URL('./jordan/', self.registration.scope);

// Match the actual index.html URLs, including their query strings. The first
// visit loads the page before the worker controls it.
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './assets/data/words.json',
  './icons/icon-192.svg', './icons/icon-512.svg',
  './styles.css?v=16', './excel-import.css?v=16', './backup-tools.css?v=16',
  './qamoosi-v340-crossplatform.css?v=340',
  './app.js?v=16', './v2-learning.js?v=16', './excel-import-v14.js?v=16',
  './backup-tools.js?v=16', './import-refresh.js?v=16', './ios-fixes.js?v=16',
  './sentence-display-v15.js?v=16', './qamoosi-v340-crossplatform.js?v=340',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE)
      .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const {request} = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== HOME.origin ||
      url.pathname.startsWith(JORDAN.pathname)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request, {cache: 'no-store'});
      if (response.ok) {
        try { await cache.put(request, response.clone()); }
        catch (_) { /* A quota failure must not hide a valid online response. */ }
      }
      return response;
    } catch (_) {
      const cached = await cache.match(request);
      if (cached) return cached;
      // Returning HTML to <script> previously caused "Unexpected token '<'".
      return (request.mode === 'navigate' && await cache.match(HOME.href)) ||
        Response.error();
    }
  })());
});

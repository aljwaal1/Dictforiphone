// Workers share Cache Storage across the origin, not just their URL scope.
const CACHE_PREFIX = 'easy-english-ai-pwa-';
const CACHE = CACHE_PREFIX + 'v358-camera-ocr-autosave-scope-isolation';
const SCOPE = new URL(self.registration.scope);
const HOME = new URL('index.html', SCOPE).href;
const ASSETS = [
  './', './index.html', './jordan-pwa.css?v=358',
  './easy-english-v345-patch.css?v=358', './jordan-pwa.js?v=358',
  './manifest.webmanifest?v=358', './assets/data/words.json?v=352',
  './icons/icon-192.svg', './icons/icon-512.svg',
];
const STATIC_PATHS = new Set(ASSETS.map(path => new URL(path, SCOPE).pathname));

function inScope(url) {
  return url.origin === SCOPE.origin && url.pathname.startsWith(SCOPE.pathname);
}

async function removeOldOwnedCaches() {
  const names = (await caches.keys()).filter(name => name !== CACHE && name.startsWith(CACHE_PREFIX));
  await Promise.all(names.map(async name => {
    const older = await caches.open(name);
    const entries = await older.keys();
    // A legacy cache may have mixed resources from sibling apps. Keep
    // ambiguous caches rather than deleting another app's offline files.
    if (entries.length && entries.every(request => inScope(new URL(request.url)))) {
      await caches.delete(name);
    }
  }));
}

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(removeOldOwnedCaches().catch(() => {}).then(() => self.clients.claim()));
});

self.addEventListener('message', event => {
  if (event.data === 'CLEAR_OLD_CACHES') event.waitUntil(removeOldOwnedCaches());
});

async function remember(cache, request, response) {
  if (response.ok) {
    try { await cache.put(request, response.clone()); }
    catch (_) { /* Storage quota must not replace a valid online response. */ }
  }
  return response;
}

async function serve(event, url) {
  const {request} = event;
  const cache = await caches.open(CACHE);
  if (request.mode !== 'navigate' && STATIC_PATHS.has(url.pathname)) {
    const cached = await cache.match(request);
    if (cached) {
      // Preserve background refresh of the bundled vocabulary and shell.
      event.waitUntil(fetch(new Request(request, {cache: 'no-cache'}))
        .then(response => remember(cache, request, response)).catch(() => {}));
      return cached;
    }
  }

  try {
    const options = request.mode === 'navigate' ? {cache: 'no-store'} : undefined;
    return await remember(cache, request, await fetch(request, options));
  } catch (_) {
    return (await cache.match(request)) ||
      (request.mode === 'navigate' && await cache.match(HOME)) ||
      Response.error();
  }
}

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (inScope(url)) event.respondWith(serve(event, url));
});

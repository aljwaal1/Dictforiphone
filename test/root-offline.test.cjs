const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');

const source = readFileSync('sw.js', 'utf8');
const html = readFileSync('index.html', 'utf8');
const scope = 'https://example.test/Dictforiphone/';
const absolute = value => new URL(value, scope).href;

function worker({network} = {}) {
  const listeners = {};
  const entries = new Map();
  const cache = {
    addAll: async paths => {
      for (const path of paths) entries.set(absolute(path), new Response('cache: '+path));
    },
    match: async input => entries.get(absolute(input.url || input)),
    put: async (request, response) => entries.set(request.url, response),
  };
  const self = {
    registration: {scope},
    addEventListener: (name, fn) => { listeners[name] = fn; },
    skipWaiting: async () => {},
    clients: {claim: async () => {}},
  };
  runInNewContext(source, {
    self, URL, Response,
    caches: {
      open: async () => cache,
      keys: async () => [],
      delete: async () => {},
      match: cache.match,
    },
    fetch: network ?? (async () => { throw Error('offline'); }),
  });
  async function init() {
    await new Promise((resolve, reject) =>
      listeners.install({waitUntil: p => p.then(resolve, reject)}));
  }
  function respond(path, mode = 'cors') {
    let handled;
    listeners.fetch({
      request: {url:absolute(path), method:'GET', mode},
      respondWith: p => { handled = p; },
    });
    return handled;
  }
  return {entries, init, respond};
}

test('first installation precaches every exact live stylesheet and script URL', async () => {
 const w = worker();
 await w.init();
 const urls = [...html.matchAll(/<script src="([^"]+)"|<link rel="stylesheet" href="([^"]+)"/g)]
  .map(match => match[1] || match[2]);
 assert.ok(urls.length >= 12);
 for (const url of urls) assert.ok(w.entries.has(absolute(url)), url);
 assert.match(await (await w.respond('app.js?v=16')).text(), /app\.js\?v=16/);
});

test('offline misses never serve HTML for scripts, and the nested PWA is not intercepted', async () => {
 const w = worker();
 await w.init();
 assert.equal((await w.respond('missing.js')).type, 'error');
 assert.equal(w.respond('jordan/index.html','navigate'), undefined);
 assert.equal(w.respond('https://other.test/script.js'), undefined);
 assert.match(await (await w.respond('index.html?offline=1', 'navigate')).text(), /index\.html/);
});

test('an HTTP failure does not replace the cached root asset', async () => {
 const w = worker({network:async()=>new Response('not found',{status:404})});
 await w.init();
 const response=await w.respond('app.js?v=16');
 assert.equal(response.status,404);
 assert.match(await w.entries.get(absolute('app.js?v=16')).text(),/cache/);
});

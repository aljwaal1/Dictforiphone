const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');

const scope = new URL('https://example.test/Dictforiphone/jordan/');
const workerCode = readFileSync(require('node:path').join(__dirname, '../sw.js'), 'utf8');
const absolute = request => new URL(request.url || request, scope).href;
const rootKey = 'qamoosi-pwa-v19';
const ownedKey = 'easy-english-ai-pwa-v357-book-library';
const mixedKey = 'easy-english-ai-pwa-test-mixed';
const rootUrl = '../index.html';

function worker() {
  const db = new Map();
  const events = {};
  const store = {
    async open(name) {
      if (!db.has(name)) db.set(name, new Map());
      const entries = db.get(name);
      return {
        addAll: async values => {
          for (const value of values) entries.set(absolute(value), new Response('cached ' + value));
        },
        put: async (request, response) => entries.set(absolute(request), response),
        match: async request => entries.get(absolute(request)),
        keys: async () => [...entries.keys()].map(url => new Request(url)),
      };
    },
    keys: async () => [...db.keys()],
    delete: async key => db.delete(key),
    match: async request => [...db.values()].find(cache => cache.has(absolute(request)))?.get(absolute(request)),
  };
  runInNewContext(workerCode, {
    URL, Request, Response, caches: store,
    fetch: async () => { throw Error('offline'); },
    self: {
      location: new URL('sw.js?v=358-camera-ocr-autosave-1', scope),
      registration: {scope: scope.href},
      addEventListener: (name, handler) => { events[name] = handler; },
      skipWaiting: async () => {},
      clients: {claim: async () => {}},
    },
  });
  async function trigger(name, data) {
    await new Promise((resolve, reject) =>
      events[name]({data, waitUntil: task => task.then(resolve, reject)}));
  }
  function handle(path, mode = 'cors') {
    let response;
    const request = new Request(absolute(path));
    Object.defineProperty(request, 'mode', {value: mode});
    events.fetch({
      request,
      respondWith: task => { response = task; },
      waitUntil: () => {},
    });
    return response;
  }
  return {db, store, trigger, handle};
}

async function makeOlderCaches(w) {
  await (await w.store.open(rootKey)).put(rootUrl, new Response('root offline'));
  await (await w.store.open(ownedKey)).put('./index.html', new Response('old Jordan'));
  const mixed = await w.store.open(mixedKey);
  await mixed.put(rootUrl, new Response('root asset'));
  await mixed.put('./index.html', new Response('nested asset'));
}

test('both activation and the cleanup message remove only positively identified nested caches', async () => {
  const w = worker();
  await makeOlderCaches(w);
  await w.trigger('install');
  await w.trigger('activate');
  await makeOlderCaches(w);
  await w.trigger('message', 'CLEAR_OLD_CACHES');
  assert.equal(w.db.has(ownedKey), false);
  assert.equal(w.db.has(mixedKey), true);
  assert.equal(w.db.has(rootKey), true);
  assert.equal(await (await (await w.store.open(rootKey)).match(rootUrl)).text(), 'root offline');
});

test('a cold offline startup reads the exact dictionary JSON URL and only navigations fall back to HTML', async () => {
  const w = worker();
  await w.trigger('install');
  const words = await w.handle('assets/data/words.json?v=352');
  assert.match(await words.text(), /cached .*words\.json\?v=352/);
  assert.equal((await w.handle('./not-cached.js')).type, 'error');
  assert.match(await (await w.handle('./?offline=1', 'navigate')).text(), /index\.html/);
  assert.equal(w.handle(rootUrl, 'navigate'), undefined);
  assert.equal(w.handle('https://outside.test/other.js'), undefined);
});

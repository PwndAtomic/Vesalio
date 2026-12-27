import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const script = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
const scope = 'https://example.test/Vesalio/';
const prefix = 'vesalio:' + scope + ':';
function setup() {
  const handlers = {}, stores = new Map();
  const key = r => typeof r === 'string' ? r : r.url;
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async k => stores.delete(k),
    open: async k => {
      if (!stores.has(k)) stores.set(k, new Map());
      const m = stores.get(k);
      return {
        match: async r => m.get(key(r))?.clone(),
        put: async (r, s) => { m.set(key(r), s.clone()); },
        addAll: async urls => { for (const u of urls) m.set(u, new Response(u)); },
      };
    },
  };
  const network = async input => {
    const url = key(input);
    if (url.endsWith('offline-manifest.json')) return Response.json({ build: 'abc', files: ['index.html', 'data-wikidata/nerves.json', 'assets/chunk.js'] });
    if (url.endsWith('models/manifest.json')) return Response.json({ rev: '123456789abc', files: ['models/nerves.glb'] });
    return new Response('network');
  };
  const self = { location: new URL(scope + 'sw.js?b=abc'), registration: { scope }, addEventListener: (n, fn) => handlers[n] = fn, skipWaiting: async () => {}, clients: { claim: async () => {} } };
  vm.runInNewContext(script, { self, URL, caches, fetch: network, setTimeout, Response, encodeURIComponent });
  const lifecycle = async name => { let p; handlers[name]({ waitUntil: v => p = v }); await p; };
  const request = async (path) => {
    let response, task;
    handlers.fetch({ request: { url: scope + path, method: 'GET', mode: 'cors', headers: new Headers() }, respondWith: p => response = p, waitUntil: p => task = p });
    const res = await response; await task; return res;
  };
  return { caches, lifecycle, request };
}
test('installation stores data and lazy chunks, not other deployments; activation preserves other apps', async () => {
  const s = setup();
  await s.caches.open('vesalio:https://example.test/Other/:build-old');
  await s.lifecycle('install');
  await s.lifecycle('activate');
  const cache = await s.caches.open(prefix + 'build-abc');
  assert.ok(await cache.match(scope + 'data-wikidata/nerves.json'));
  assert.ok(await cache.match(scope + 'assets/chunk.js'));
  assert.ok((await s.caches.keys()).includes('vesalio:https://example.test/Other/:build-old'));
  assert.ok(await (await s.caches.open(prefix + 'meta')).match(scope + 'models/manifest.json'));
});
test('model cache writes finish with the fetch event, and same-revision legacy downloads remain available', async () => {
  const s = setup(); await s.lifecycle('install');
  const legacy = await s.caches.open('vesalio-models-123456789abc');
  await legacy.put(scope + 'models/old.glb', new Response('legacy'));
  assert.equal(await (await s.request('models/old.glb')).text(), 'legacy');
  assert.equal(await (await s.request('models/nerves.glb')).text(), 'network');
  assert.ok(await (await s.caches.open(prefix + 'models-123456789abc')).match(scope + 'models/nerves.glb'));
});

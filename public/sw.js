// Offline cache for the website (not used in the apps: they carry everything themselves).
// Two kinds of cache:
//  - one per build (vesalio-<build>): the page, scripts, styles and data. A new version starts with a fresh one and old ones are removed.
//  - one for the 3D models (vesalio-models-<rev>): the .glb files are large (hundreds of MB) and hardly ever change, so they stay in the cache over new versions.
//    <rev> is a fingerprint of all model files, written by scripts/web-prepare.mjs into models/manifest.json. The models are only downloaded again when a model really changed.
// The start page: the network first, but when it takes longer than 1.5 s the copy of this build is used (the network answer still updates the cache).
// The version file and this file always come from the network.
const BUILD = new URL(self.location.href).searchParams.get('b') || 'dev';
const CACHE = 'vesalio-' + BUILD;
const MODELS = 'vesalio-models-';
const SLOW_MS = 1500;

let revPromise = null;
const modelRev = () => {
  if (!revPromise) {
    revPromise = fetch(new URL('models/manifest.json', self.registration.scope).href, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : {}))
      .then((j) => String((j && j.rev) || ''))
      .catch(() => '');
  }
  return revPromise;
};

const modelCacheName = async () => {
  const rev = await modelRev();
  if (rev) return MODELS + rev;
  // no manifest (offline): use the newest model cache that exists
  const keys = (await caches.keys()).filter((k) => k.startsWith(MODELS));
  return keys.length ? keys[keys.length - 1] : MODELS + '0';
};

self.addEventListener('install', () => { self.skipWaiting(); });

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const rev = await modelRev();
    for (const k of await caches.keys()) {
      if (k.startsWith('vesalio-models-')) { if (rev && k !== MODELS + rev) await caches.delete(k); }
      else if (k.startsWith('vesalio-') && k !== CACHE) await caches.delete(k);
    }
    await self.clients.claim();
  })());
});

const put = (cache, req, res) => { try { cache.put(req, res).catch(() => undefined); } catch { /* not cacheable */ } };

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const isModel = url.pathname.includes('/models/') && url.pathname.endsWith('.glb');
  const never = url.pathname.endsWith('/version.json') || url.pathname.endsWith('/sw.js') || url.pathname.endsWith('/models/manifest.json');
  const fresh = req.mode === 'navigate' || never || url.pathname.endsWith('/index.html');

  event.respondWith((async () => {
    if (isModel) {
      const mc = await caches.open(await modelCacheName());
      const hit = await mc.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok && res.status === 200) put(mc, req, res.clone());
      return res;
    }
    const cache = await caches.open(CACHE);
    if (fresh) {
      const network = fetch(req).then((res) => { if (res.ok && !never) put(cache, req, res.clone()); return res; });
      const cached = never ? null : (await cache.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? (await cache.match(new URL('./', self.registration.scope).href)) || (await cache.match(new URL('./index.html', self.registration.scope).href)) : null);
      if (cached) {
        return Promise.race([network, new Promise((resolve) => setTimeout(() => resolve(cached), SLOW_MS))]).catch(() => cached);
      }
      try { return await network; } catch {
        const offline = await cache.match(new URL('./', self.registration.scope).href) || await cache.match(new URL('./index.html', self.registration.scope).href);
        if (offline && req.mode === 'navigate') return offline;
        throw new Error('offline');
      }
    }
    const hit = await cache.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok && res.status === 200) put(cache, req, res.clone());
    return res;
  })());
});

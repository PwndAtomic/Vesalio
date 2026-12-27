// Offline cache for the website (not used in the apps: they carry everything themselves).
// Two kinds of cache:
//  - one per build (vesalio-<build>): the page, scripts, styles and data. A new version starts with a fresh one and old ones are removed.
//  - one for the 3D models (vesalio-models-v2): the .glb files are large (hundreds of MB) and hardly ever change, so they stay in the cache over new versions.
//    Every model has its OWN fingerprint (revs in models/manifest.json, written by scripts/web-prepare.mjs) and is stored under it.
//    When one model changes, only that model is downloaded again; all the others stay in the cache. (Before, one fingerprint covered all models, so one change meant downloading everything again.)
// The start page: the network first, but when it takes longer than 1.5 s the copy of this build is used (the network answer still updates the cache).
// The version file, the model list and this file always come from the network.
const BUILD = new URL(self.location.href).searchParams.get('b') || 'dev';
const CACHE = 'vesalio-' + BUILD;
const MODELS = 'vesalio-models-v2';
const LEGACY_MODELS = 'vesalio-models-'; // the old caches, one per fingerprint of all models: removed
const SLOW_MS = 1500;

let manifestPromise = null;
/** The model list of this deployment: per-model fingerprints (revs), and the old single fingerprint (rev) as a fallback. */
const manifest = () => {
  if (!manifestPromise) {
    manifestPromise = fetch(new URL('models/manifest.json', self.registration.scope).href, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : {}))
      .then((j) => ({ revs: j && j.revs && typeof j.revs === 'object' ? j.revs : {}, rev: String((j && j.rev) || '') }))
      .catch(() => ({ revs: {}, rev: '' }));
  }
  return manifestPromise;
};

/** Path of a file inside the site, for example models/z-anatomy/skeleton.glb */
const relPath = (url) => url.pathname.slice(new URL(self.registration.scope).pathname.length);
/** The fingerprint of one model; without per-model fingerprints the old single one is used for every model. */
const revOf = (m, rel) => (m.revs[rel] !== undefined ? String(m.revs[rel]) : Object.keys(m.revs).length === 0 && m.rev ? m.rev : '');
/** The key under which a model is stored: its address plus its own fingerprint. */
const keyFor = (url, rev) => new Request(url.origin + url.pathname + '?v=' + rev);

self.addEventListener('install', () => { self.skipWaiting(); });

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) {
      if (k === MODELS) continue;
      if (k.startsWith(LEGACY_MODELS) || (k.startsWith('vesalio-') && k !== CACHE)) await caches.delete(k);
    }
    // models that changed or are gone from the list are removed; the others stay
    const m = await manifest();
    if (Object.keys(m.revs).length > 0) {
      const mc = await caches.open(MODELS);
      for (const req of await mc.keys()) {
        const u = new URL(req.url);
        const rel = relPath(u);
        if (m.revs[rel] === undefined || u.searchParams.get('v') !== String(m.revs[rel])) await mc.delete(req);
      }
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
      const mc = await caches.open(MODELS);
      const rev = revOf(await manifest(), relPath(url));
      if (rev) {
        const key = keyFor(url, rev);
        const hit = await mc.match(key);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok && res.status === 200) put(mc, key, res.clone());
        return res;
      }
      // no fingerprint known (offline, or a model that is not in the list): a stored copy is used, otherwise the network
      const any = await mc.match(req, { ignoreSearch: true });
      return any || fetch(req);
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

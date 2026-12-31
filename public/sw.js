// Offline cache for the website (not used in the apps: they carry everything themselves).
// Two kinds of cache:
//  - one per build (vesalio-<build>): the page, scripts, styles and data. A new version starts with a fresh one and old ones are removed.
//  - one for the 3D models (vesalio-models-v2): the .glb files are large (hundreds of MB) and hardly ever change, so they stay in the cache over new versions.
//    Every model has its OWN fingerprint (revs in models/manifest.json, written by scripts/web-prepare.mjs) and is stored under it.
//    When one model changes, only that model is downloaded again; all the others stay in the cache. (Before, one fingerprint covered all models, so one change meant downloading everything again.)
// The models may be hosted on another address than the page (base in models/manifest.json, see MODEL_BASE in scripts/web-prepare.mjs). Then the models are fetched from there and
// stored under that address; a copy stored under the old address is removed. Only the address in the list is handled: other addresses are left alone.
// The start page: the network first, but when it takes longer than 1.5 s the copy of this build is used (the network answer still updates the cache).
// The version file and this file always come from the network.
// The model list (models/manifest.json) comes from the network too, but the last good one is kept in its own cache (vesalio-manifest-v1): when the network is not there, or does not answer within 4 seconds,
// that copy is used. Without it a start with no connection would not know the fingerprints or the model host (base), and the stored models could not be found.
// A list that could not be loaded is not remembered for ever (20 seconds), a good one for 10 minutes, and only a list that came from the network is used to clean the model cache.
// A model is only stored when it really is one: a page of a captive portal or an error page that comes back with status 200 would otherwise sit in the cache under the fingerprint of the model and break it until the cache is cleared.
const BUILD = new URL(self.location.href).searchParams.get('b') || 'dev';
const CACHE = 'vesalio-' + BUILD;
const MODELS = 'vesalio-models-v2';
const LEGACY_MODELS = 'vesalio-models-'; // the old caches, one per fingerprint of all models: removed
const MANIFEST = 'vesalio-manifest-v1'; // the last model list that came from the network
const SLOW_MS = 1500;
const MANIFEST_MS = 4000; // a model list that takes longer than this is replaced by the stored copy
const FRESH_MS = 10 * 60 * 1000, RETRY_MS = 20 * 1000;
const manifestUrl = () => new URL('models/manifest.json', self.registration.scope).href;

/** The model list: from the network (and stored when it is good), otherwise the stored copy. { res, live } or null when there is neither. */
async function validManifest(response) {
  try {
    const m = await response.clone().json();
    if (!m || !Array.isArray(m.files) || !m.files.length ||
        !m.files.every(f => typeof f === 'string' && f.startsWith('models/') && !f.includes('..'))) return false;
    if (m.base && !['https:', 'http:'].includes(new URL(m.base).protocol)) return false;
    if (m.revs === undefined) return typeof m.rev === 'string' && m.rev.length > 0;
    return !!m.revs && typeof m.revs === 'object' && !Array.isArray(m.revs) &&
      Object.keys(m.revs).length === m.files.length &&
      m.files.every(f => typeof m.revs[f] === 'string' && m.revs[f].length > 0);
  } catch { return false; }
}
const manifestResponse = async () => {
  const cache = await caches.open(MANIFEST);
  const key = manifestUrl();
  let timer;
  try {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const slow = new Promise((_, reject) => { timer = setTimeout(() => { if (ctl) ctl.abort(); reject(new Error('slow')); }, MANIFEST_MS); });
    const res = await Promise.race([fetch(key, ctl ? { cache: 'no-store', signal: ctl.signal } : { cache: 'no-store' }), slow]);
    if (res.ok && res.status === 200 && await Promise.race([validManifest(res),slow])) {
      try { await cache.put(key, res.clone()); } catch { /* not cacheable */ }
      return { res, live: true };
    }
  } catch { /* offline, or too slow */ } finally { clearTimeout(timer); }
  const hit = await cache.match(key);
  return hit && await validManifest(hit) ? { res: hit, live: false } : null;
};

let manifestPromise = null, manifestAt = 0, manifestLive = false;
/** The model list of this deployment: per-model fingerprints (revs), the old single fingerprint (rev) as a fallback, the address of the model host (base, empty = next to the page) and whether it came from the network (live). */
const manifest = () => {
  if (!manifestPromise || Date.now() - manifestAt > (manifestLive ? FRESH_MS : RETRY_MS)) {
    manifestAt = Date.now(); manifestLive = false;
    manifestPromise = manifestResponse()
      .then(async (r) => {
        const j = r ? await r.res.json().catch(() => ({})) : {};
        manifestLive = !!r && r.live;
        return { revs: j && j.revs && typeof j.revs === 'object' ? j.revs : {}, rev: String((j && j.rev) || ''), base: j && typeof j.base === 'string' ? j.base : '', live: manifestLive };
      })
      .catch(() => ({ revs: {}, rev: '', base: '', live: false }));
  }
  return manifestPromise;
};

/** The address (origin) the models come from: the model host of the list, or the page itself. */
const originOf = (m) => { try { return m.base ? new URL(m.base).origin : self.location.origin; } catch { return self.location.origin; } };
/** Path of a model, for example models/z-anatomy/skeleton.glb (the page and the model host both have it after their own start of the path) */
const relPath = (url) => { const i = url.pathname.indexOf('/models/'); return i < 0 ? url.pathname.slice(new URL(self.registration.scope).pathname.length) : url.pathname.slice(i + 1); };
/** The fingerprint of one model; without per-model fingerprints the old single one is used for every model. */
const revOf = (m, rel) => (m.revs[rel] !== undefined ? String(m.revs[rel]) : Object.keys(m.revs).length === 0 && m.rev ? m.rev : '');
/** The key under which a model is stored: its address plus its own fingerprint. */
const keyFor = (url, rev) => new Request(url.origin + url.pathname + '?v=' + rev);

self.addEventListener('install', () => { self.skipWaiting(); });

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) {
      if (k === MODELS || k === MANIFEST) continue;
      if (k.startsWith(LEGACY_MODELS) || (k.startsWith('vesalio-') && k !== CACHE)) await caches.delete(k);
    }
    // models that changed, are gone from the list or are stored under another address are removed; the others stay (only by a list that came from the network)
    const m = await manifest();
    if (m.live && Object.keys(m.revs).length > 0) {
      const mc = await caches.open(MODELS);
      const origin = originOf(m);
      for (const req of await mc.keys()) {
        const u = new URL(req.url);
        const rel = relPath(u);
        if (u.origin !== origin || m.revs[rel] === undefined || u.searchParams.get('v') !== String(m.revs[rel])) await mc.delete(req);
      }
    }
    await self.clients.claim();
  })());
});

const put = (cache, req, res) => { try { cache.put(req, res).catch(() => undefined); } catch { /* not cacheable */ } };

/** Is this answer a model file? Not when it is a web page or JSON, and not when a binary glTF file does not start with the letters glTF. When it cannot be told, yes. */
const looksLikeModel = async (res) => {
  try {
    const type = (res.headers && typeof res.headers.get === 'function' && res.headers.get('content-type')) || '';
    if (/text\/html|application\/json/i.test(type)) return false;
    const body = res.body;
    if (body && typeof body.getReader === 'function') {
      const reader = body.getReader();
      const { value } = await reader.read();
      try { reader.cancel(); } catch { /* done */ }
      if (value && value.length >= 4) return value[0] === 0x67 && value[1] === 0x6c && value[2] === 0x54 && value[3] === 0x46;
    }
  } catch { /* cannot tell: keep it */ }
  return true;
};
/** Stores a model answer under its key, after it has been checked; the page gets the answer at once. */
const putModel = async (cache, key, res) => {
  try {
    const copy = res.clone();
    if (await looksLikeModel(res.clone())) await cache.put(key, copy);
  } catch { /* quota or unavailable cache */ }
};

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isModel = url.pathname.includes('/models/') && url.pathname.endsWith('.glb');
  if (!sameOrigin && !isModel) return;
  const never = url.pathname.endsWith('/version.json') || url.pathname.endsWith('/sw.js') || url.pathname.endsWith('/models/manifest.json');
  const fresh = req.mode === 'navigate' || never || url.pathname.endsWith('/index.html');
  const scopePath = new URL(self.registration.scope).pathname;
  const appRoute = url.pathname === scopePath + 'app/' || url.pathname === scopePath + 'app/index.html';
  const homeRoute = url.pathname === scopePath || url.pathname === scopePath + 'index.html';
  const appNavigation = req.mode === 'navigate' && (appRoute || homeRoute);
  const navBase = appRoute ? 'app/' : './';

  // the model list: from the network, or from the copy of the last good one
  if (sameOrigin && url.pathname.endsWith('/models/manifest.json')) {
    event.respondWith((async () => { const r = await manifestResponse(); if (r) return r.res; throw new Error('offline'); })());
    return;
  }

  event.respondWith((async () => {
    if (isModel) {
      const m = await manifest();
      if (!sameOrigin && url.origin !== originOf(m)) return fetch(req); // a model from an address that is not in the list: not stored
      const mc = await caches.open(MODELS);
      const rev = revOf(m, relPath(url));
      if (rev) {
        const key = keyFor(url, rev);
        const hit = await mc.match(key);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok && res.status === 200) {
          const write = putModel(mc, key, res);
          event.waitUntil?.(write);
        }
        return res;
      }
      // no fingerprint known (offline, or a model that is not in the list): a stored copy is used, otherwise the network
      const any = await mc.match(req, { ignoreSearch: true });
      return any || fetch(req);
    }
    const cache = await caches.open(CACHE);
    if (fresh) {
      const network = fetch(req).then((res) => { if (res.ok && !never) put(cache, req, res.clone()); return res; });
      const cached = never ? null : (await cache.match(req, { ignoreSearch: true })) || (appNavigation ? (await cache.match(new URL(navBase, self.registration.scope).href)) || (await cache.match(new URL(navBase + 'index.html', self.registration.scope).href)) : null);
      if (cached) {
        return Promise.race([network, new Promise((resolve) => setTimeout(() => resolve(cached), SLOW_MS))]).catch(() => cached);
      }
      try { return await network; } catch {
        const offline = await cache.match(new URL(navBase, self.registration.scope).href) || await cache.match(new URL(navBase + 'index.html', self.registration.scope).href);
        if (offline && appNavigation) return offline;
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

// Website offline cache. Assets are scoped by deployment and build; GLBs by model revision.
const BUILD = new URL(self.location.href).searchParams.get('b') || 'dev';
const PREFIX = 'vesalio:' + self.registration.scope + ':';
const CACHE = PREFIX + 'build-' + BUILD;
const MODELS = PREFIX + 'models-';
const META = PREFIX + 'meta';
const SLOW_MS = 1500;
const manifestUrl = new URL('models/manifest.json', self.registration.scope).href;

let revPromise = null;
const modelRev = () => {
  if (!revPromise) {
    const pending = (async () => {
      const cache = await caches.open(META);
      try {
        const res = await fetch(manifestUrl, { cache: 'no-store' });
        if (res.ok) {
          const j = await res.clone().json();
          if (typeof j.rev === 'string' && j.rev) {
            await cache.put(manifestUrl, res).catch(() => undefined);
            return j.rev;
          }
        }
      } catch { /* offline: use the last known manifest */ }
      try { return (await (await cache.match(manifestUrl))?.json())?.rev || ''; } catch { return ''; }
    })();
    revPromise = pending;
    pending.then((rev) => { if (!rev && revPromise === pending) revPromise = null; });
  }
  return revPromise;
};
const modelCacheName = async () => {
  const rev = await modelRev();
  if (rev) return MODELS + rev;
  const keys = (await caches.keys()).filter((k) => k.startsWith(MODELS));
  return keys.length ? keys[keys.length - 1] : MODELS + '0';
};

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    // Precache this exact build so the first offline reload has scripts, styles, data and lazy chunks.
    const manifest = await fetch(new URL('offline-manifest.json', self.registration.scope).href, { cache: 'no-store' });
    if (!manifest.ok) throw new Error('Offline manifest unavailable');
    const data = await manifest.json();
    if (data.build !== BUILD || !Array.isArray(data.files)) throw new Error('Offline manifest does not match build');
    const urls = data.files.map((file) => {
      const url = new URL(file.split('/').map(encodeURIComponent).join('/'), self.registration.scope);
      if (!url.href.startsWith(self.registration.scope)) throw new Error('Invalid offline file');
      return url.href;
    });
    const cache = await caches.open(CACHE);
    // Small batches limit parallel requests and memory use on mobile browsers.
    for (let i = 0; i < urls.length; i += 12) await cache.addAll(urls.slice(i, i + 12));
    // Store the model revision even if the user goes offline immediately after installation.
    await modelRev();
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Preserve the previous build while existing tabs finish switching to the new one.
    const keys = (await caches.keys()).filter((k) => k.startsWith(PREFIX + 'build-') && k !== CACHE);
    for (const k of keys.slice(0, -1)) await caches.delete(k);
    // Keep model caches until the user clears them, so an update never discards offline models unexpectedly.
    await self.clients.claim();
  })());
});

const put = async (cache, req, res) => { try { await cache.put(req, res); } catch { /* quota or non-cacheable response */ } };

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (!url.href.startsWith(self.registration.scope)) return;
  const isModel = url.pathname.includes('/models/') && url.pathname.endsWith('.glb');
  const never = url.pathname.endsWith('/version.json') || url.pathname.endsWith('/sw.js') || url.pathname.endsWith('/offline-manifest.json');
  if (never) return;
  if (url.href === manifestUrl) {
    event.respondWith((async () => {
      const meta = await caches.open(META);
      try {
        const res = await fetch(req, { cache: 'no-store' });
        if (res.ok) await put(meta, manifestUrl, res.clone());
        return res;
      } catch (e) { const hit = await meta.match(manifestUrl); if (hit) return hit; throw e; }
    })());
    return;
  }
  // Await cache writes, even when the cached navigation is returned before the network response.
  let finish = Promise.resolve();
  const response = (async () => {
    if (isModel) {
      const mc = await caches.open(await modelCacheName());
      const hit = await mc.match(req);
      if (hit) return hit;
      const rev = await modelRev();
      // Existing installs used a shared cache name. Only reuse exact URLs for this revision.
      if (rev && (await caches.keys()).includes('vesalio-models-' + rev)) {
        const legacy = await (await caches.open('vesalio-models-' + rev)).match(req);
        if (legacy) return legacy;
      }
      const res = await fetch(req);
      if (res.ok && res.status === 200) finish = put(mc, req, res.clone());
      return res;
    }
    const cache = await caches.open(CACHE);
    const fresh = req.mode === 'navigate' || url.pathname.endsWith('/index.html');
    if (fresh) {
      const cached = (await cache.match(req, { ignoreSearch: true })) || (await cache.match(new URL('index.html', self.registration.scope).href));
      const network = fetch(req);
      // Do not store a newer build's HTML under this worker's old build id.
      if (cached) return Promise.race([network.then((r) => r.ok ? r : cached), new Promise((resolve) => setTimeout(() => resolve(cached), SLOW_MS))]).catch(() => cached);
      return network;
    }
    const hit = await cache.match(req);
    if (hit) return hit;
    // A tab on the preceding build may still request a hashed lazy chunk.
    if (url.pathname.includes('/assets/')) {
      for (const name of (await caches.keys()).filter((k) => k.startsWith(PREFIX + 'build-') && k !== CACHE)) {
        const previous = await (await caches.open(name)).match(req);
        if (previous) return previous;
      }
    }
    const res = await fetch(req);
    if (res.ok && res.status === 200) finish = put(cache, req, res.clone());
    return res;
  })();
  event.respondWith(response);
  event.waitUntil(response.then(() => finish, () => undefined));
});

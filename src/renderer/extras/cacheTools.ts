// Settings, Data, "Clear cache" on the website (not in the Windows app, which has its own cache folder).
// Before, the size shown was the estimate of the browser for the whole site (navigator.storage.estimate). That number is only updated some time after a deletion, so it looked as if clearing did nothing.
// Now the size is the sum of the sizes (Content-Length) of the files in the offline caches of the site (vesalio-*: the page and the 3D models); right after clearing it is 0 and downloaded again files add up again.
// If the files have no known size, the estimate of the browser is used. "Clear cache" removes every vesalio-* cache (page, scripts and models: the models are downloaded again when needed)
// and the store of the atlas pictures (IndexedDB osteo-cache).
/* eslint-disable @typescript-eslint/no-explicit-any */

async function measure(): Promise<{ bytes: number; entries: number }> {
  let bytes = 0, entries = 0;
  try {
    for (const k of await caches.keys()) {
      if (!k.startsWith('vesalio-')) continue;
      const c = await caches.open(k);
      for (const req of await c.keys()) {
        entries++;
        const n = Number((await c.match(req))?.headers.get('content-length'));
        if (Number.isFinite(n) && n > 0) bytes += n;
      }
    }
  } catch { /* no cache storage */ }
  return { bytes, entries };
}

export function wrapCacheApi(api: any): void {
  if (!api || api.__cacheWrapped || typeof caches === 'undefined' || navigator.userAgent.includes('Electron')) return;
  api.__cacheWrapped = true;
  const origSize = typeof api.cacheSize === 'function' ? api.cacheSize.bind(api) : null;
  api.cacheSize = async (): Promise<number> => {
    const { bytes, entries } = await measure();
    if (entries === 0) return 0;
    if (bytes > 0) return bytes;
    return origSize ? ((await origSize()) as number) : 0;
  };
  api.clearCache = async (): Promise<void> => {
    try { for (const k of await caches.keys()) if (k.startsWith('vesalio-')) await caches.delete(k); } catch { /* no cache storage */ }
    await new Promise<void>((done) => {
      try { const r = indexedDB.deleteDatabase('osteo-cache'); r.onsuccess = () => done(); r.onerror = () => done(); r.onblocked = () => done(); } catch { done(); }
    });
  };
}

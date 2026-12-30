// The load governor: the viewer only loads what is needed, watches the memory, cancels background downloads that are no longer needed, repairs failed downloads and keeps the stored models tidy.
// It reaches the running viewer through window.__vesalioEngine and changes nothing in the engine file. The rules themselves are in extras/perfCore.ts (tested in scripts/test-perf.mjs).
// 1. ONLY WHAT IS NEEDED. A layer that somebody asks for is always loaded. A layer that the viewer would load in the background (the loop preloadAll, explicitly marked as background) is only loaded
//    on a good connection (no data saver, no mobile data, not 3G or slower), with no memory pressure and while the loaded triangles stay under 80% of what this kind of device can carry. Otherwise it is skipped
//    and loads the moment it is switched on. The setting "load everything in the background" keeps working: this only holds back what the device cannot carry.
// 2. MEMORY. Every 5 seconds: triangles that are loaded, the JavaScript heap (where the browser tells it), textures and geometries. High pressure stops background loading and cancels running background downloads and tidies the stored
//    files of the other anatomy model when the storage is over 80% full; critical pressure also lowers the quality one level (at most twice, with a message).
// 3. CANCEL. A background download that is running is cancelled when the connection turns to data saver, mobile or slow, when the memory is under pressure and when the tab has been hidden for a minute.
//    The layer goes back to "not loaded" (no error message) and loads when it is asked for. A download that somebody asks for in the meantime is no longer a background download and is never cancelled.
// 4. REPAIR. A layer that fails to load is tried again (after 1.5 s, then 4 s, not for a missing file); when the connection is gone it waits for it to come back; the second retry first removes the stored copy of that model
//    (it may be the damaged one). When the connection comes back, layers that are switched on and failed are loaded again.
// Switch off with localStorage osteo.ui.hooks = 'off' or ?nohooks=1 (see engineHooks.ts). Look at what it did: Alt+Shift+P.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { addressOf, budgetFor, inactiveSetPath, isBackgroundPreload, preloadVerdict, pressureOf, retriable, retryDelay, type Pressure } from './perfCore';
import { counters, deviceNow, snapshot } from './perfMonitor';
import { isModelRequest, urlOf } from './dataSaver';
import { stepDownQuality } from './qualityStep';
import { activeModelSet } from './modelSet';

const MODELS = 'vesalio-models-v2';
const log = (level: 'info' | 'warn', msg: string): void => { try { (window as any).osteo?.log?.(level, 'loadGovernor: ' + msg); } catch { /* the log is only a help */ } };
const sleep = (ms: number): Promise<void> => new Promise((r) => { window.setTimeout(r, ms); });
const addr = (u: string): string => addressOf(u, document.baseURI);

export function startLoadGovernor(e: any): void {
  if (e.__vsGov) return;
  if (typeof e.ensureLayer !== 'function' || !e.layers || typeof e.layers.get !== 'function') return;
  e.__vsGov = true;

  const bg = new Set<string>();                    // addresses of model files that are being loaded in the background
  const ctls = new Map<string, AbortController>(); // the controllers of those downloads
  const owner = new Map<string, string>();         // address -> layer
  const cancelled = new Set<string>();             // layers whose background download was cancelled by this governor
  let cancelledAt = 0;
  let pressure: Pressure = 'ok';

  const urlsOf = (id: string): string[] => {
    const info = e.layers.get(id)?.info;
    const list: string[] = [info?.modelUrl, ...(info?.extraModelUrls ?? [])].filter((x: unknown): x is string => typeof x === 'string' && x.length > 0);
    return list.flatMap((u) => [addr(u), addr(u.replace(/\.glb$/i, '.lod1.glb'))]);
  };

  // ---- downloads of background layers get a controller of their own, so they can be cancelled
  const fetch0 = window.fetch.bind(window);
  window.fetch = ((input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const k = isModelRequest(input) ? addr(urlOf(input)) : '';
    if (!k || !bg.has(k)) return fetch0(input as RequestInfo, init);
    const ctl = new AbortController();
    const outer = init?.signal ?? (input instanceof Request ? input.signal : null);
    if (outer) { if (outer.aborted) ctl.abort(); else outer.addEventListener('abort', () => ctl.abort(), { once: true }); }
    ctls.set(k, ctl);
    if (typeof input === 'string' || input instanceof URL) return fetch0(input, { ...init, signal: ctl.signal });
    return fetch0(new Request(input, { signal: ctl.signal }));
  }) as typeof fetch;

  const cancelBackground = (reason: string): void => {
    if (ctls.size === 0) return;
    const before = cancelled.size;
    for (const [k, ctl] of ctls) { const id = owner.get(k); if (id) cancelled.add(id); ctl.abort(); }
    ctls.clear();
    cancelledAt = Date.now();
    counters.cancelled += cancelled.size - before;
    log('info', `background downloads cancelled: ${reason}`);
  };

  // a cancelled download is not an error: no message in the log, and the layer is "not loaded" again
  const o = (window as any).osteo;
  if (o && typeof o.log === 'function' && !o.__govLog) {
    o.__govLog = true;
    const log0 = o.log.bind(o);
    o.log = (level: string, msg: string): void => {
      if (level === 'error' && Date.now() - cancelledAt < 10000 && /^layer \S+: .*(AbortError|aborted)/i.test(String(msg))) return;
      log0(level, msg);
    };
  }
  const reset = (id: string): void => {
    const st = e.layers.get(id)?.state;
    if (st && st.load === 'error') { st.load = 'idle'; st.error = null; try { e.emit?.(); } catch { /* the viewer draws on its own */ } }
  };

  // ---- repair: a stored copy that is damaged is removed, so the next try goes to the network
  const purge = async (id: string): Promise<void> => {
    try {
      if (!(await caches.has(MODELS))) return;
      const mc = await caches.open(MODELS);
      const want = new Set(urlsOf(id));
      for (const req of await mc.keys()) if (want.has(addr(req.url))) { await mc.delete(req); counters.repaired++; }
    } catch { /* no cache storage */ }
  };
  const onceOnline = (ms: number): Promise<void> => new Promise((resolve) => {
    const done = (): void => { window.removeEventListener('online', done); window.clearTimeout(t); resolve(); };
    const t = window.setTimeout(done, ms);
    window.addEventListener('online', done);
  });
  const loadWithRetry = async (id: string, load: (layer: string) => Promise<void>): Promise<void> => {
    for (let attempt = 0; ; attempt++) {
      await load(id);
      const st = e.layers.get(id)?.state;
      if (!st || st.load !== 'error' || attempt >= 2 || !retriable(String(st.error ?? ''))) return;
      counters.retried++;
      log('warn', `layer ${id} failed, trying again (${attempt + 1} of 2): ${String(st.error).slice(0, 120)}`);
      if (!navigator.onLine) await onceOnline(30000); else await sleep(retryDelay(attempt));
      if (attempt === 1) await purge(id);
    }
  };

  // ---- the gate in front of every layer load
  const ensure0 = e.ensureLayer.bind(e);
  e.ensureLayer = async (id: string, intent: 'foreground' | 'background' = 'foreground'): Promise<void> => {
    const rt = e.layers.get(id);
    const state = rt?.state;
    if (!rt || !state || state.load === 'loaded' || state.load === 'unavailable') return ensure0(id);
    const background = isBackgroundPreload(intent, state.visible);
    if (background) {
      const s = snapshot(e);
      const dev = deviceNow();
      const b = budgetFor(dev);
      const v = preloadVerdict(dev, pressureOf(s, b), s.triangles, b);
      if (!v.ok) { counters.vetoed++; log('info', `layer ${id} is not loaded in the background: ${v.why}`); return; }
      const urls = urlsOf(id);
      for (const u of urls) { bg.add(u); owner.set(u, id); }
      try { await ensure0(id); } finally {
        for (const u of urls) { bg.delete(u); ctls.delete(u); owner.delete(u); }
        if (cancelled.delete(id)) reset(id);
      }
      return;
    }
    for (const u of urlsOf(id)) { bg.delete(u); ctls.delete(u); } // asked for now: no longer a background download
    return loadWithRetry(id, ensure0);
  };

  window.addEventListener('online', () => {
    for (const [id, rt] of e.layers) if (rt.state?.load === 'error' && rt.state.visible && retriable(String(rt.state.error ?? ''))) void e.ensureLayer(id);
  });

  // ---- memory
  let tidyAt = 0, lastStep = 0, steps = 0;
  const tidyCache = async (): Promise<void> => {
    if (Date.now() - tidyAt < 60000) return;
    tidyAt = Date.now();
    try {
      const est = await navigator.storage?.estimate?.();
      const used = est?.usage ?? 0, quota = est?.quota ?? 0;
      if (!quota || used / quota < 0.8 || !(await caches.has(MODELS))) return;
      const mc = await caches.open(MODELS);
      const set = activeModelSet();
      let n = 0;
      for (const req of await mc.keys()) if (inactiveSetPath(new URL(req.url).pathname, set)) { await mc.delete(req); n++; }
      if (n) log('info', `storage is over 80% full: ${n} stored files of the other anatomy model were removed`);
    } catch { /* no cache storage */ }
  };
  const watch = (): void => {
    if (document.visibilityState !== 'visible') return;
    const s = snapshot(e);
    const b = budgetFor(deviceNow());
    const p = pressureOf(s, b);
    if (p !== pressure) { log('info', `memory pressure ${pressure} -> ${p} (triangles ${s.triangles} of ${b.triangles}, heap ${Math.round(s.heapUsed / 1048576)} MB)`); pressure = p; }
    if (p === 'ok') return;
    cancelBackground('memory pressure');
    void tidyCache();
    if (p === 'critical' && steps < 2 && Date.now() - lastStep > 30000 && stepDownQuality(e, 'weinig geheugen', 'low on memory')) { steps++; lastStep = Date.now(); }
  };
  window.setInterval(watch, 5000);
  window.setTimeout(() => { void tidyCache(); }, 10000);

  // ---- connection and tab
  const conn = (navigator as any).connection;
  conn?.addEventListener?.('change', () => { const d = deviceNow(); if (d.saveData || d.cellular || d.slow) cancelBackground('the connection is slow or metered'); });
  let hiddenTimer = 0;
  document.addEventListener('visibilitychange', () => {
    window.clearTimeout(hiddenTimer);
    if (document.hidden) hiddenTimer = window.setTimeout(() => cancelBackground('the tab has been hidden for a minute'), 60000);
  });

  (window as any).__vsGov = { cancelBackground, pressure: () => pressure, background: () => [...bg] };
}

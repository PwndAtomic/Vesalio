// Measures by itself how the app runs on this device, and keeps the last 20 sessions on this device (localStorage osteo.perf.v1). Nothing is sent anywhere.
// Per session: how long the start took (first picture, the viewer ready), the frame time while the model is moved (median and the slow 5%), the highest memory use (JavaScript heap where the browser tells it,
// triangles that were loaded, textures and geometries that are on the graphics card), and how often the load governor held back, cancelled or repaired a download.
// To look at it: Alt+Shift+P, or window.__vsPerf.open() / .live() / .history() in the console.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { budgetFor, frameStats, trimHistory, type Device, type FrameStats } from './perfCore';
import { T, el, modal } from './ui18';
import { activeModelSet } from './modelSet';

const KEY = 'osteo.perf.v1';
const MAX_SESSIONS = 20;
const MODELS = 'vesalio-models-v2';
const MANIFEST = 'vesalio-manifest-v1';

export interface Counters { vetoed: number; cancelled: number; retried: number; repaired: number }
export const counters: Counters = { vetoed: 0, cancelled: 0, retried: 0, repaired: 0 };

export interface Snap { triangles: number; heapUsed: number; heapLimit: number; textures: number; geometries: number; calls: number }

interface Entry {
  sid: number; at: number; device: string; quality: string; set: string;
  dcl: number; fcp: number; ready: number; frames: FrameStats; heapPeakMB: number; trianglesPeak: number; textures: number; counters: Counters;
}

/** The kind of device, from what the browser tells (some values are not known in every browser: 0 or false then). */
export function deviceNow(): Device {
  const nav = navigator as any;
  const c = nav.connection;
  let coarse = false;
  try { coarse = window.matchMedia('(pointer: coarse)').matches; } catch { /* unknown */ }
  return {
    memGB: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 0, cores: navigator.hardwareConcurrency || 0, coarse,
    saveData: !!c?.saveData, cellular: c?.type === 'cellular', slow: ['slow-2g', '2g', '3g'].includes(String(c?.effectiveType)),
  };
}

/** What is in memory now, as far as the browser tells. The graphics card memory itself cannot be read: triangles, textures and geometries are the stand-ins. */
export function snapshot(e: any): Snap {
  let triangles = 0;
  try { for (const rt of e.layers.values()) if (rt.state?.load === 'loaded') triangles += Number(rt.state.triangles) || 0; } catch { /* no layers yet */ }
  const mem = (performance as any).memory;
  const info = e.renderer?.info;
  return {
    triangles, heapUsed: mem?.usedJSHeapSize ?? 0, heapLimit: mem?.jsHeapSizeLimit ?? 0,
    textures: info?.memory?.textures ?? 0, geometries: info?.memory?.geometries ?? 0, calls: info?.render?.calls ?? 0,
  };
}

const live = { frames: [] as number[], heapPeak: 0, trianglesPeak: 0, textures: 0, ready: 0 };

function read(): Entry[] {
  try { const v: unknown = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? (v as Entry[]) : []; } catch { return []; }
}

function entryOf(e: any, sid: number): Entry {
  const nav = performance.getEntriesByType?.('navigation')?.[0] as PerformanceNavigationTiming | undefined;
  const d = deviceNow();
  return {
    sid, at: Date.now(), device: d.coarse ? (Math.min(screen.width, screen.height) < 600 ? 'phone' : 'tablet') : 'desktop', quality: String(e.quality ?? ''), set: activeModelSet(),
    dcl: Math.round(nav?.domContentLoadedEventEnd ?? 0), fcp: Math.round(performance.getEntriesByName?.('first-contentful-paint')?.[0]?.startTime ?? 0), ready: live.ready,
    frames: frameStats(live.frames), heapPeakMB: Math.round(live.heapPeak / 1048576), trianglesPeak: live.trianglesPeak, textures: live.textures, counters: { ...counters },
  };
}

function save(e: any, sid: number): void {
  try {
    const list = read();
    const entry = entryOf(e, sid);
    const at = list.findIndex((x) => x.sid === sid);
    if (at >= 0) list[at] = entry; else list.push(entry);
    localStorage.setItem(KEY, JSON.stringify(trimHistory(list, MAX_SESSIONS)));
  } catch { /* storage not available */ }
}

const mb = (n: number): string => (n >= 1073741824 ? (n / 1073741824).toFixed(1) + ' GB' : Math.round(n / 1048576) + ' MB');

export async function openPerf(): Promise<void> {
  const e = (window as any).__vesalioEngine;
  if (!e) return;
  const snap = snapshot(e);
  const budget = budgetFor(deviceNow());
  let usage = 0, quota = 0, models = 0, listKept = false;
  try { const est = await navigator.storage?.estimate?.(); usage = est?.usage ?? 0; quota = est?.quota ?? 0; } catch { /* unknown */ }
  try {
    if (await caches.has(MODELS)) models = (await (await caches.open(MODELS)).keys()).length;
    listKept = await caches.has(MANIFEST);
  } catch { /* no cache storage */ }
  const f = frameStats(live.frames);
  const past = read().slice(-6).reverse();
  modal(T('Prestaties', 'Performance'), (body, foot, close) => {
    const grid = el('div', 'ex18-status');
    const row = (a: string, b: string): void => { grid.appendChild(el('b', '', a)); grid.appendChild(el('span', '', b)); };
    row(T('Start (viewer klaar)', 'Start (viewer ready)'), live.ready ? live.ready + ' ms' : '-');
    row(T('Beeld bewegen', 'Moving the picture'), f.n ? `${f.p50.toFixed(0)} ms (≈ ${Math.round(1000 / Math.max(1, f.p50))} fps), 5% traagst ${f.p95.toFixed(0)} ms` : T('nog niet gemeten: beweeg het model', 'not measured yet: move the model'));
    row(T('Kwaliteit', 'Quality'), String(e.quality ?? '-'));
    row(T('Driehoeken geladen', 'Triangles loaded'), `${snap.triangles.toLocaleString()} / ${budget.triangles.toLocaleString()}`);
    row(T('Texturen en geometrieën', 'Textures and geometries'), `${snap.textures} / ${snap.geometries}`);
    row(T('Geheugen (JavaScript)', 'Memory (JavaScript)'), snap.heapLimit ? `${mb(snap.heapUsed)} / ${mb(snap.heapLimit)}` : T('onbekend in deze browser', 'not known in this browser'));
    row(T('Opslag van de site', 'Site storage'), usage ? mb(usage) + (quota ? ' / ' + mb(quota) : '') : '-');
    row(T('Modellen in het geheugen van de site', 'Models in the site storage'), String(models));
    row(T('Modellijst bewaard voor offline', 'Model list kept for offline'), listKept ? T('ja', 'yes') : T('nee', 'no'));
    row(T('Achtergrond laden', 'Background loading'), T(`${counters.vetoed} tegengehouden, ${counters.cancelled} geannuleerd`, `${counters.vetoed} held back, ${counters.cancelled} cancelled`));
    row(T('Herstel', 'Repair'), T(`${counters.retried} nieuwe pogingen, ${counters.repaired} beschadigde kopieën gewist`, `${counters.retried} retries, ${counters.repaired} damaged copies removed`));
    body.appendChild(grid);
    if (past.length) {
      body.appendChild(el('h3', '', T('Eerdere sessies', 'Earlier sessions')));
      const ul = el('ul', 'plain-list');
      for (const p of past) ul.appendChild(el('li', '', `${new Date(p.at).toLocaleString()} · ${p.device} · ${p.quality} · ${T('klaar na', 'ready after')} ${p.ready || '-'} ms · ${T('beeld', 'frame')} ${p.frames.n ? p.frames.p50.toFixed(0) + ' ms' : '-'}`));
      body.appendChild(ul);
    }
    body.appendChild(el('p', 'muted small', T('Alles blijft op dit apparaat en wordt nergens naartoe gestuurd.', 'Everything stays on this device and is not sent anywhere.')));
    const ok = el('button', 'ex18-btn primary', T('Sluiten', 'Close')); ok.type = 'button'; ok.addEventListener('click', close);
    foot.append(el('span', ''), ok);
  });
}

export function startPerfMonitor(e: any): void {
  if (e.__vsPerf) return;
  e.__vsPerf = true;
  const sid = Date.now();
  let motionAt = 0;
  const moved = (): void => { motionAt = performance.now(); };
  e.controls?.addEventListener?.('change', moved);
  const cv: HTMLElement | undefined = e.renderer?.domElement;
  cv?.addEventListener('wheel', moved, { passive: true });
  cv?.addEventListener('pointermove', (ev: PointerEvent) => { if (ev.buttons) moved(); }, { passive: true });

  const readyTimer = window.setInterval(() => {
    if (e.ready) { live.ready = Math.round(performance.now()); window.clearInterval(readyTimer); }
  }, 100);

  window.setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    const s = snapshot(e);
    live.heapPeak = Math.max(live.heapPeak, s.heapUsed);
    live.trianglesPeak = Math.max(live.trianglesPeak, s.triangles);
    live.textures = Math.max(live.textures, s.textures);
    const ms = Number(e.frameMs) > 0 ? Number(e.frameMs) : Number(e.fps) > 0 ? 1000 / Number(e.fps) : 0;
    if (ms > 0 && performance.now() - motionAt < 700) { live.frames.push(ms); if (live.frames.length > 600) live.frames.shift(); }
  }, 1000);

  const flush = (): void => save(e, sid);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  window.addEventListener('pagehide', flush);
  window.setInterval(flush, 60000);
  window.addEventListener('keydown', (ev) => { if (ev.altKey && ev.shiftKey && !ev.ctrlKey && !ev.metaKey && ev.key.toLowerCase() === 'p') { ev.preventDefault(); void openPerf(); } });
  (window as any).__vsPerf = { open: openPerf, history: read, live: () => ({ ...live, frames: frameStats(live.frames), counters: { ...counters }, now: snapshot(e), device: deviceNow() }) };
}

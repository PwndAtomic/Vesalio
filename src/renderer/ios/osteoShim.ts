// window.osteo for the web, Windows and phone builds: the same API the old Electron main process offered, kept in the web view
// (localStorage, IndexedDB for thumbnails) and the app bundle (data/*.json and models/*.glb served next to index.html).
// The website may serve the models from another address: models/manifest.json then has a "base" (see MODEL_BASE in scripts/web-prepare.mjs) and every model address starts with it.
import type { Bootstrap, LandmarkAnchor, LayerInfo, LayerStatus, LegalBundle, OsteoApi, Settings, Structure } from '../../shared/types';
import { applyOp, defaultProgress, makeExport, parseImport, sanitizeOp, sanitizeProgress, type Progress } from '../../shared/progressModel';
import { sanitizeSession, type Session } from '../../shared/sessionModel';
import { defaultQuizData, sanitizeQuizData, type QuizData } from '../../shared/quizModel';

declare const __OSTEO_APP__: string | undefined;

const KEY = { settings: 'osteo.settings', progress: 'osteo.progress', session: 'osteo.session', quiz: 'osteo.quiz', anchors: 'osteo.anchors', dutch: 'osteo.dutch' };
try { if (localStorage.getItem('osteo.webFast') !== '1') { const s = JSON.parse(localStorage.getItem(KEY.settings) ?? '{}') as { quality?: string }; if (s && s.quality === 'high') { s.quality = 'medium'; localStorage.setItem(KEY.settings, JSON.stringify(s)); } localStorage.setItem('osteo.webFast', '1'); } } catch { /* storage not available */ }
try { if (localStorage.getItem('osteo.webFast2') !== '1') { const s = JSON.parse(localStorage.getItem(KEY.settings) ?? '{}') as { quality?: string }; if (s && s.quality === 'balanced') { s.quality = 'medium'; localStorage.setItem(KEY.settings, JSON.stringify(s)); } localStorage.setItem('osteo.webFast2', '1'); } } catch { /* storage not available */ }
try { if (localStorage.getItem('osteo.webLight') !== '1') { const s = JSON.parse(localStorage.getItem(KEY.settings) ?? '{}') as { theme?: string }; if (s && s.theme === 'dark') { s.theme = 'light'; localStorage.setItem(KEY.settings, JSON.stringify(s)); } localStorage.setItem('osteo.webLight', '1'); } } catch { /* storage not available */ }

// iPhone 14 Pro: 6 GB RAM and a web view with its own memory limit, so layers load on demand (not all at once) by default.
const DEFAULT_SETTINGS: Settings = {
  language: 'nl', theme: 'light', nameDisplay: 'both', backdrop: 'none', accent: 'coral', reduceMotion: 'system', onboardingDone: false, pronunciation: true,
  quality: 'medium', sounds: false, showFps: false, parallax: false, cursorGlow: false, preloadAll: false, qualityDefaultV2: true,
};

function read<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
function write(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full: the data of this session stays in memory only */ }
}
const dataDir = (): string => (localStorage.getItem('osteo.modelSet') === 'bodyparts3d' ? 'data-bp' : 'data');
async function json<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return (await r.json()) as T;
}
interface ModelList { present: Set<string>; base: string }
let modelList: Promise<ModelList> | null = null;
/** The bundle lists its model files in models/manifest.json (made by scripts/ios-prepare.mjs and scripts/web-prepare.mjs): no download is needed to find out what is there.
 * base is the address the models are served from (empty = next to index.html), with a closing slash. */
function models(): Promise<ModelList> {
  if (!modelList) {
    modelList = json<{ files: string[]; base?: unknown }>('models/manifest.json').then((m) => {
      if (!Array.isArray(m.files) || !m.files.every((f) => typeof f === 'string')) throw new Error('Invalid model manifest');
      const b = typeof m.base === 'string' && /^https:\/\//.test(m.base) ? m.base : '';
      return { present: new Set(m.files), base: b && !b.endsWith('/') ? b + '/' : b };
    }).catch(() => { window.setTimeout(() => { modelList = null; }, 5000); return { present: new Set<string>(), base: '' }; });
  }
  return modelList;
}
async function exists(rel: string): Promise<boolean> {
  return (await models()).present.has(rel);
}

// ---- once, on first start of this version: a strong computer on a good connection loads every layer in the background, so switching layers on is instant.
// Phones and weak or slow setups keep loading on demand. The setting can be changed in Settings at any time.
function performanceDefaults(): void {
  try {
    if (localStorage.getItem('osteo.perfv3')) return;
    localStorage.setItem('osteo.perfv3', '1');
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
    const fine = !!window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    const slow = !!nav.connection?.saveData || ['slow-2g', '2g', '3g'].includes(nav.connection?.effectiveType ?? '');
    const app = navigator.userAgent.includes('Electron');
    if (fine && !slow && (app || (nav.deviceMemory ?? 0) >= 8)) write(KEY.settings, { ...read<Partial<Settings>>(KEY.settings, {}), preloadAll: true });
  } catch { /* keep the defaults */ }
}

// ---- thumbnails are kept between sessions (IndexedDB), so the lists do not have to be drawn again at every start
const THUMB_PREFIX = (typeof __OSTEO_APP__ === 'string' ? __OSTEO_APP__ : '0') + ':';
let dbPromise: Promise<IDBDatabase | null> | null = null;
function thumbDb(): Promise<IDBDatabase | null> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const r = indexedDB.open('osteo-thumbs', 1);
        r.onupgradeneeded = () => { r.result.createObjectStore('t'); };
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => resolve(null);
      } catch { resolve(null); }
    });
  }
  return dbPromise;
}
async function thumbsGet(keys: string[]): Promise<Record<string, string>> {
  const db = await thumbDb();
  if (!db || keys.length === 0) return {};
  return new Promise((resolve) => {
    const out: Record<string, string> = {};
    try {
      const tx = db.transaction('t', 'readonly');
      const st = tx.objectStore('t');
      for (const k of keys) { const rq = st.get(THUMB_PREFIX + k); rq.onsuccess = () => { if (typeof rq.result === 'string') out[k] = rq.result; }; }
      tx.oncomplete = () => resolve(out); tx.onerror = () => resolve(out); tx.onabort = () => resolve(out);
    } catch { resolve(out); }
  });
}
async function thumbPut(key: string, value: string): Promise<void> {
  const db = await thumbDb();
  if (!db) return;
  try { db.transaction('t', 'readwrite').objectStore('t').put(value, THUMB_PREFIX + key); } catch { /* storage full */ }
}
async function thumbsClear(): Promise<void> {
  const db = await thumbDb();
  if (!db) return;
  try { db.transaction('t', 'readwrite').objectStore('t').clear(); } catch { /* ignore */ }
}

// ---- files: save a picture or a backup to the device, and open one
const stamp = (): string => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
const coarse = (): boolean => !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

/** A data: address becomes a file without fetch() (the page's content policy does not allow fetching data: addresses). */
function dataUrlToBlob(u: string): Blob {
  const comma = u.indexOf(',');
  const head = u.slice(0, comma), body = u.slice(comma + 1);
  const mime = /^data:([^;,]+)/.exec(head)?.[1] ?? 'image/png';
  if (!/;base64/.test(head)) return new Blob([decodeURIComponent(body)], { type: mime });
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function pickTextFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json,text/plain';
    input.onchange = () => { const f = input.files?.[0]; if (!f) { resolve(null); return; } void f.text().then(resolve, () => resolve(null)); };
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}

// ---- presentation mode = real full screen of the page
const fsListeners = new Set<(on: boolean) => void>();
if (typeof document !== 'undefined') document.addEventListener('fullscreenchange', () => { const on = !!document.fullscreenElement; fsListeners.forEach((f) => f(on)); });

interface LayerDef {
  id: LayerInfo['id']; latin: string; dutch: string; english: string; order: number; dataFile: string;
  modelFile: string; modelFolder: string; availability: string; unavailableReason: string | null; extraModelFiles?: string[];
}

async function loadLayers(): Promise<LayerInfo[]> {
  const dutch = read<Record<string, string>>(KEY.dutch, {});
  const defs = (await json<{ layers: LayerDef[] }>(dataDir() + '/layers.json')).layers.sort((a, b) => a.order - b.order);
  const { base } = await models();
  return Promise.all(defs.map(async (def): Promise<LayerInfo> => {
    let structures: Structure[] = [];
    try { structures = (await json<{ structures: Structure[] }>(`${dataDir()}/${def.dataFile}`)).structures; } catch { /* layer without data */ }
    for (const st of structures) { const own = dutch[st.id]; if (own) st.dutch = own; }
    const rel = `models/${def.modelFolder}/${def.modelFile}`;
    const url = base + rel;
    const there = await exists(rel);
    const status: LayerStatus = there ? 'ready' : def.availability === 'not-available' ? 'not-available' : 'models-missing';
    const extra: string[] = [];
    if (there) for (const f of def.extraModelFiles ?? []) { const r = `models/${def.modelFolder}/${f}`; if (await exists(r)) extra.push(base + r); }
    return {
      id: def.id, latin: def.latin, dutch: def.dutch, english: def.english, order: def.order, modelFile: def.modelFile, modelFolder: def.modelFolder,
      availability: def.availability, unavailableReason: def.unavailableReason, status, modelUrl: there ? url : null, extraModelUrls: extra, structures,
    } as LayerInfo;
  }));
}

export function installWebShim(): void {
  const api: OsteoApi = {
    async bootstrap(): Promise<Bootstrap> {
      performanceDefaults();
      const [config, layers, regions, landmarks, defaults] = await Promise.all([
        json<Bootstrap['config']>('app.config.json'),
        loadLayers(),
        json<{ regions: Bootstrap['regions'] }>(dataDir() + '/regions.json').then((r) => r.regions),
        json<{ landmarks: Bootstrap['landmarks'] }>(dataDir() + '/landmarks.json').then((r) => r.landmarks).catch(() => []),
        json<Record<string, LandmarkAnchor>>(dataDir() + '/landmark-anchors.default.json').catch(() => ({})),
      ]);
      const anchors = { ...(defaults as Record<string, LandmarkAnchor>), ...read<Record<string, LandmarkAnchor>>(KEY.anchors, {}) };
      const anatomyStandard = await json<NonNullable<Bootstrap['anatomyStandard']>>('data/anatomy-standard.json').then((d) => (d.pages.length > 0 ? d : null)).catch(() => null);
      const none = 'none' as const;
      return {
        config, settings: { ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(KEY.settings, {}) }, layers, regions,
        micaActive: false, windowsBuild: 0, presentationMode: false, smokeTest: false, userModelsDir: '', dataRoot: '',
        landmarks, landmarkAnchors: anchors, progress: sanitizeProgress(read<unknown>(KEY.progress, null)) ?? defaultProgress(),
        session: sanitizeSession(read<unknown>(KEY.session, null)), modelSignatures: {},
        recovered: { settings: none, progress: none, session: none, quiz: none },
        quiz: sanitizeQuizData(read<unknown>(KEY.quiz, null)) ?? defaultQuizData(), anatomyStandard,
      };
    },
    async setSettings(patch) {
      const next = { ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(KEY.settings, {}), ...patch };
      write(KEY.settings, next);
      return next;
    },
    async togglePresentation() {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch { /* full screen not allowed here */ }
      return !!document.fullscreenElement;
    },
    onPresentationChanged: (cb: (on: boolean) => void) => { fsListeners.add(cb); return () => { fsListeners.delete(cb); }; },
    openModelsFolder: async () => undefined,
    log: (level, message) => { if (level !== 'info') console[level === 'error' ? 'error' : 'warn'](message); },
    smokeResult: () => undefined,
    saveLandmarkAnchors: async (anchors) => { write(KEY.anchors, anchors); },
    saveDutchName: async (id, name) => {
      const all = read<Record<string, string>>(KEY.dutch, {});
      const clean = name.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 80);
      if (clean) all[id] = clean; else delete all[id];
      write(KEY.dutch, all);
    },
    async saveScreenshot(dataUrl) {
      let blob: Blob;
      try { blob = dataUrlToBlob(dataUrl); } catch { return null; }
      const name = 'Vesalio-' + stamp() + '.png';
      // touch devices: the share sheet (Save to Photos, send); computers: a normal download
      if (coarse()) {
        try {
          const file = new File([blob], name, { type: 'image/png' });
          if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return 'Gedeeld / shared'; }
        } catch { /* cancelled or not available: download instead */ }
      }
      try { download(blob, name); return name; } catch { return null; }
    },
    async progressOp(raw) {
      const op = sanitizeOp(raw);
      const cur = sanitizeProgress(read<unknown>(KEY.progress, null)) ?? defaultProgress();
      const next = op ? applyOp(cur, op) : cur;
      write(KEY.progress, next);
      return next;
    },
    saveSession: (session: Session) => { write(KEY.session, session); },
    async exportProgress() {
      const text = JSON.stringify(makeExport('OsteoAtlas', sanitizeProgress(read<unknown>(KEY.progress, null)) ?? defaultProgress()), null, 1);
      const name = 'Vesalio-voortgang-' + stamp() + '.json';
      try { download(new Blob([text], { type: 'application/json' }), name); return name; } catch { /* no download: clipboard */ }
      try { await navigator.clipboard.writeText(text); return 'klembord / clipboard'; } catch { return null; }
    },
    async importProgress() {
      const text = await pickTextFile();
      if (!text) return { ok: false, message: 'cancelled', progress: null };
      let parsed: unknown;
      try { parsed = JSON.parse(text); } catch { return { ok: false, message: 'not JSON', progress: null }; }
      const p = parseImport(parsed);
      if (!p) return { ok: false, message: 'not an OsteoAtlas export', progress: null };
      const next = applyOp(sanitizeProgress(read<unknown>(KEY.progress, null)) ?? defaultProgress(), { type: 'merge', progress: p });
      write(KEY.progress, next);
      return { ok: true, message: 'ok', progress: next };
    },
    async cacheSize() {
      try { return (await navigator.storage?.estimate?.())?.usage ?? 0; } catch { return 0; }
    },
    async clearCache() {
      try { for (const k of await caches.keys()) if (k.startsWith('vesalio-')) await caches.delete(k); } catch { /* no cache storage */ }
      await thumbsClear();
    },
    async clearHistory() {
      const next = applyOp(sanitizeProgress(read<unknown>(KEY.progress, null)) ?? defaultProgress(), { type: 'clearHistory' });
      write(KEY.progress, next);
      return next;
    },
    async resetApp() { Object.values(KEY).forEach((k) => localStorage.removeItem(k)); await thumbsClear(); location.reload(); return true; },
    getThumbs: (keys: string[]) => thumbsGet(keys),
    putThumb: (key: string, dataUrl: string) => thumbPut(key, dataUrl),
    saveQuiz: async (data: QuizData) => { write(KEY.quiz, data); },
    async getLegal(): Promise<LegalBundle> {
      const credits = await json<NonNullable<LegalBundle['credits']>>('legal/CREDITS.json').catch(() => null);
      const thirdParty = await fetch('legal/THIRD_PARTY_LICENSES.txt').then((r) => (r.ok ? r.text() : '')).catch(() => '');
      return { credits, thirdParty, licenses: [] };
    },
    exportQuizPdf: async () => null,
  };
  (window as unknown as { osteo: OsteoApi }).osteo = api;
}

export type { Progress };

// ---- version 1.7.2: the app starts in medium quality with Latin names only. This is set ONCE per device, the first time this version starts
// (new and existing users alike); after that Settings decides. qualityDefaultV2 is set so that the older "move to High once" step does not undo it.
(function startSettings172(): void {
  try {
    if (localStorage.getItem('osteo.start172')) return;
    localStorage.setItem('osteo.start172', '1');
    write(KEY.settings, { ...read<Partial<Settings>>(KEY.settings, {}), quality: 'medium', nameDisplay: 'latin', qualityDefaultV2: true });
  } catch { /* keep the defaults */ }
})();

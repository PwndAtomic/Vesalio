// Anonymous statistics and your own daily goal, for the site and the apps (same code).
// - The daily goal and the overview in Settings stay on this device (localStorage) and are never sent anywhere. There is no name and no account.
// - Anonymous statistics: while the page or app is open it tells the statistics service (osteoatlas-stats) every 30 seconds that a session is alive. It sends only a random code that exists in memory
//   for this session and coarse classes, never exact values: platform, kind of screen, theme, language, version, browser, system, screen width class, pixel density class, connection type,
//   processor and memory class, installed or in the browser, WebGL yes or no, quality setting, visit count class, how long ago the first visit was, and how much has been learned (class).
//   No address, no device number, nothing that needs a permission. The service forgets the code 90 seconds after the last sign. Country and province are worked out by the network and only counted.
//   Settings, Profile has the switch and a test button.
// A new user sees one short notice about this before anything is sent.

declare const __OSTEO_APP__: string | undefined;

const STATS_URL = 'https://osteoatlas-stats.pwndatomic.workers.dev';
// the version comes from app.config.json (set at build time), so a new version number never has to be typed here
const VERSION = typeof __OSTEO_APP__ === 'string' && /^[0-9][0-9.]{0,9}$/.test(__OSTEO_APP__) ? __OSTEO_APP__ : '1.7.1';
const K_STATS = 'osteo.profile.stats'; // '0' = off
const K_ASKED = 'osteo.profile.asked'; // the notice has been shown
const K_GOAL = 'osteo.profile.goal';
const K_FIRST = 'osteo.profile.first'; // time of the first visit (stays on this device, only a class is sent)
const K_VISITS = 'osteo.profile.visits'; // number of visits (stays on this device, only a class is sent)
const K_OLD_NAME = 'osteo.profile.name'; // an earlier version kept a name here: removed
const BEAT_MS = 30000;

const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string): void => { try { localStorage.setItem(k, v); } catch { /* storage not available */ } };
const erase = (k: string): void => { try { localStorage.removeItem(k); } catch { /* storage not available */ } };

const nl = (): boolean => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');
const T = (a: string, b: string): string => (nl() ? a : b);

function platform(): 'web' | 'ios' | 'android' | 'desktop' {
  const ua = navigator.userAgent || '';
  if (ua.includes('Electron')) return 'desktop';
  if (location.protocol === 'capacitor:') return 'ios';
  if (location.hostname === 'localhost' && /Android/i.test(ua)) return 'android';
  return 'web';
}

function device(): 'phone' | 'tablet' | 'desktop' {
  try {
    if (!window.matchMedia('(pointer: coarse)').matches) return 'desktop';
    return Math.min(screen.width, screen.height) < 600 ? 'phone' : 'tablet';
  } catch { return 'desktop'; }
}

function theme(): 'light' | 'dark' { return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }

function randomCode(): string {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Coarse classes about this device and how it is used. Sent once per session, with the first message. */
function classes(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    const ua = navigator.userAgent || '';
    out.browser = /Edg\//.test(ua) ? 'edge' : /OPR\/|Opera/.test(ua) ? 'opera' : /SamsungBrowser/.test(ua) ? 'samsung' : /Firefox|FxiOS/.test(ua) ? 'firefox' : /Chrome|CriOS/.test(ua) ? 'chrome' : /Safari/.test(ua) ? 'safari' : 'other';
    out.os = /Windows/.test(ua) ? 'windows' : /Android/.test(ua) ? 'android' : (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) ? 'ios' : /Mac OS X|Macintosh/.test(ua) ? 'macos' : /Linux|X11/.test(ua) ? 'linux' : 'other';
    const w = window.innerWidth;
    out.viewport = w < 480 ? 'xs' : w < 768 ? 'sm' : w < 1100 ? 'md' : w < 1600 ? 'lg' : 'xl';
    const r = window.devicePixelRatio || 1;
    out.dpr = r < 1.25 ? 'd1' : r < 1.75 ? 'd15' : r < 2.5 ? 'd2' : 'd3';
    const nav = navigator as Navigator & { connection?: { effectiveType?: string }; deviceMemory?: number; standalone?: boolean };
    const c = nav.connection?.effectiveType;
    out.conn = c === 'slow-2g' || c === '2g' ? 'c2g' : c === '3g' ? 'c3g' : c === '4g' ? 'c4g' : 'unknown';
    const k = navigator.hardwareConcurrency || 0;
    if (k > 0) out.cores = k <= 2 ? 'k2' : k <= 4 ? 'k4' : k <= 8 ? 'k8' : 'k12';
    const m = nav.deviceMemory;
    out.mem = !m ? 'unknown' : m <= 2 ? 'm2' : m <= 4 ? 'm4' : 'm8';
    const p = platform();
    out.mode = p === 'ios' || p === 'android' || window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true ? 'installed' : 'browser';
    try { const cv = document.createElement('canvas'); out.webgl = cv.getContext('webgl2') || cv.getContext('webgl') ? 'yes' : 'no'; } catch { out.webgl = 'no'; }
    try { const q = (JSON.parse(read('osteo.settings') || '{}') as { quality?: string }).quality; if (q) out.quality = q; } catch { /* no settings */ }
    const visits = Number(read(K_VISITS)) || 1;
    out.visits = visits <= 1 ? 'v1' : visits <= 5 ? 'v2_5' : 'v6';
    const days = (Date.now() - (Number(read(K_FIRST)) || Date.now())) / 86400000;
    out.age = days < 1 ? 'a0' : days < 7 ? 'a7' : days < 30 ? 'a30' : 'a31';
    const ov = readOverview();
    out.learned = ov.learned === 0 ? 'l0' : ov.learned < 10 ? 'l1_9' : ov.learned < 50 ? 'l10_49' : ov.learned < 200 ? 'l50_199' : 'l200';
    out.fav = ov.favourites > 0 ? 'yes' : 'no';
  } catch { /* the classes are optional */ }
  return out;
}

let sid = '';
let timer = 0;
let started = false;

/** What the last message to the statistics service did: code -1 = nothing sent yet, 0 = no connection or blocked, otherwise the HTTP code. */
export interface StatsStatus { ok: boolean; code: number; at: number }
let status: StatsStatus = { ok: false, code: -1, at: 0 };
export function getStatus(): StatsStatus { return status; }

export function statsEnabled(): boolean { return read(K_STATS) !== '0'; }

function send(first: boolean): Promise<void> {
  if (!sid) sid = randomCode();
  const lang = (document.documentElement.lang || navigator.language || 'en').slice(0, 2).toLowerCase();
  try {
    return fetch(STATS_URL + '/ping', {
      method: 'POST',
      mode: 'cors',
      credentials: 'omit',
      keepalive: true,
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ sid, first, platform: platform(), device: device(), theme: theme(), lang, version: VERSION, ...(first ? classes() : {}) }),
    }).then((r) => { status = { ok: r.ok, code: r.status, at: Date.now() }; })
      .catch(() => { status = { ok: false, code: 0, at: Date.now() }; });
  } catch { status = { ok: false, code: 0, at: Date.now() }; return Promise.resolve(); }
}

/** Sends one message now (only when the statistics are on) and returns what came back. Used by the test button in Settings. */
export function testNow(): Promise<StatsStatus> {
  if (!statsEnabled()) return Promise.resolve(status);
  return send(!started && !sid).then(() => status);
}

function stopStats(): void {
  if (timer) { window.clearInterval(timer); timer = 0; }
  started = false;
  sid = '';
}

function startStats(): void {
  if (started || !statsEnabled()) return;
  started = true;
  void send(true);
  timer = window.setInterval(() => { if (document.visibilityState === 'visible') void send(false); }, BEAT_MS);
}

// ---------------------------------------------------------------- what Settings, Profile uses

export function setStatsEnabled(on: boolean): void {
  write(K_ASKED, '1');
  if (on) { erase(K_STATS); startStats(); } else { write(K_STATS, '0'); stopStats(); }
}

export function getGoal(): number {
  const n = Number(read(K_GOAL));
  return Number.isFinite(n) && n >= 1 && n <= 200 ? Math.round(n) : 5;
}

export function setGoal(n: number): void {
  write(K_GOAL, String(Math.min(200, Math.max(1, Math.round(n) || 5))));
}

export interface Overview { learned: number; today: number; streak: number; best: number; favourites: number; recent: number }

const dayKey = (ms: number): string => { const d = new Date(ms); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };

/** Your own numbers, worked out on this device from your saved progress: structures learned, learned today, days in a row, favourites. */
export function readOverview(): Overview {
  const out: Overview = { learned: 0, today: 0, streak: 0, best: 0, favourites: 0, recent: 0 };
  try {
    const raw = JSON.parse(read('osteo.progress') || 'null') as { learned?: Record<string, number>; favorites?: string[]; recent?: string[] } | null;
    if (!raw) return out;
    const times = Object.values(raw.learned || {}).filter((v) => typeof v === 'number');
    out.learned = times.length;
    out.favourites = (raw.favorites || []).length;
    out.recent = (raw.recent || []).length;
    const days = new Set(times.map(dayKey));
    out.today = times.filter((v) => dayKey(v) === dayKey(Date.now())).length;
    let cursor = Date.now();
    if (!days.has(dayKey(cursor))) cursor -= 86400000;
    while (days.has(dayKey(cursor))) { out.streak++; cursor -= 86400000; }
    const sorted = [...days].map((k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); }).sort((a, b) => a - b);
    let run = 0;
    for (let i = 0; i < sorted.length; i++) {
      run = i > 0 && Math.round((sorted[i] - sorted[i - 1]) / 86400000) === 1 ? run + 1 : 1;
      if (run > out.best) out.best = run;
    }
  } catch { /* unreadable progress: all zeros */ }
  return out;
}

// ---------------------------------------------------------------- the one-time notice

function showNotice(): void {
  if (document.querySelector('.osp-note')) return;
  if (!document.getElementById('osp-css')) {
    const s = document.createElement('style');
    s.id = 'osp-css';
    s.textContent = '.osp-note{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 14px);transform:translateX(-50%);z-index:2000;display:flex;gap:12px;align-items:center;max-width:min(560px,calc(100vw - 24px));padding:10px 14px;border-radius:14px;border:1px solid #2a3446;background:#1b2230;color:#e8edf5;box-shadow:0 10px 30px rgba(0,0,0,.4);font:13px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}html[data-theme=light] .osp-note{background:#fffaf0;color:#2b2a27;border-color:#e3d9c6}.osp-note button{border:0;border-radius:9px;padding:7px 14px;font:600 13px system-ui,sans-serif;cursor:pointer;background:#59d2e0;color:#0b1220;flex:none}';
    document.head.appendChild(s);
  }
  const box = document.createElement('div');
  box.className = 'osp-note';
  box.setAttribute('role', 'status');
  const msg = document.createElement('span');
  msg.textContent = T('Vesalio telt anoniem hoeveel mensen de app gebruiken (alleen tellers, geen naam of adres). Uitzetten kan bij Instellingen, Profiel.', 'Vesalio counts anonymously how many people use the app (counters only, no name or address). You can turn it off in Settings, Profile.');
  const ok = document.createElement('button');
  ok.type = 'button';
  ok.textContent = 'OK';
  let done = false;
  const close = (): void => { if (done) return; done = true; box.remove(); write(K_ASKED, '1'); startStats(); };
  ok.addEventListener('click', close);
  box.append(msg, ok);
  document.body.appendChild(box);
  window.setTimeout(close, 20000);
}

/** Shows the notice once the welcome dialog (language, theme, colour) is gone, at the latest after 30 seconds. */
function whenCalm(run: () => void): void {
  const t0 = Date.now();
  const tick = (): void => { if (!document.querySelector('.modal-backdrop') || Date.now() - t0 > 30000) run(); else window.setTimeout(tick, 1500); };
  window.setTimeout(tick, 1200);
}

export function startProfile(): void {
  erase(K_OLD_NAME); // no names are kept any more
  if (!read(K_FIRST)) write(K_FIRST, String(Date.now()));
  write(K_VISITS, String((Number(read(K_VISITS)) || 0) + 1));
  const go = (): void => {
    if (!statsEnabled()) { write(K_ASKED, '1'); return; }
    if (read(K_ASKED) === '1') startStats(); else whenCalm(showNotice);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true });
  else go();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && started) void send(false); });
  window.addEventListener('focus', () => { if (started) void send(false); });
}

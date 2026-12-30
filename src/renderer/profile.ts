// Anonymous statistics and your own daily goal, for the site and the apps (same code).
// - The daily goal, your notes, your pins and the overview in Settings stay on this device (localStorage) and are never sent anywhere. There is no name and no account.
// - Anonymous statistics: while the page or app is open it tells the statistics service (osteoatlas-stats) every 30 seconds that a session is alive. It sends only a random code that exists in memory
//   for this session and coarse classes, never exact values: platform, kind of screen, theme, language, version, browser, system, screen width class, pixel density class, connection type,
//   processor and memory class, installed or in the browser, WebGL yes or no, quality setting, visit count class, how long ago the first visit was, how much has been learned (class),
//   name display, accent colour, screen orientation, touch yes or no, system colour scheme, reduced motion yes or no, browser language, load speed class, where the visitor came from (class: direct, GitHub, Google ...),
//   time zone (whole hours), days-in-a-row class and daily goal class. With every beat it also says whether the person is ACTIVE (clicked, tapped, scrolled or typed in the last minute) or idle.
//   Since 1.8.0 it also sends counts of usage events (see extras/usage.ts): which screens were opened, quiz and flashcard starts and finishes, which layers were switched on, the Latin names of structures
//   that were looked at, counts of searches without results, errors and speed classes. Never the text of a note, a pin, or a search.
//   No address, no device number, nothing that needs a permission. The service forgets the code 90 seconds after the last sign. Country, region and city are worked out by the network from the connection;
//   the live view shows them (and a position rounded to about 11 km) only while the session is open, the totals only count them.
//   Settings, Data has the statistics switch. Sharing is ON by default: on the first visit, once the welcome dialog is gone, a one-time notice says that anonymous statistics are shared and that they can be turned off in Settings, Data.
//   The notice has a "Do not share" button (switches the statistics off at once) and an OK button; it closes by itself after 15 seconds, and the statistics then stay on.
// Nothing is sent before that notice has been shown, and nothing at all once the switch is off (osteo.profile.stats = '0').

declare const __OSTEO_APP__: string | undefined;

const STATS_URL = 'https://osteoatlas-stats.pwndatomic.workers.dev';
// the version comes from app.config.json (set at build time), so a new version number never has to be typed here
const VERSION = typeof __OSTEO_APP__ === 'string' && /^[0-9][0-9.]{0,9}$/.test(__OSTEO_APP__) ? __OSTEO_APP__ : '1.8.1';
const K_STATS = 'osteo.profile.stats'; // '1' = on, '0' = switched off (notice or Settings); empty = first visit (switched on when the notice is shown)
const K_NOTICE = 'osteo.profile.notice'; // '1' = the information notice has been shown
const NOTICE_MS = 15000; // the notice closes by itself after this time
const K_GOAL = 'osteo.profile.goal';
const K_FIRST = 'osteo.profile.first'; // time of the first visit (stays on this device, only a class is sent)
const K_VISITS = 'osteo.profile.visits'; // number of visits (stays on this device, only a class is sent)
const K_OLD_NAME = 'osteo.profile.name'; // an earlier version kept a name here: removed
const BEAT_MS = 30000;
const ACTIVE_MS = 60000; // active = something was clicked, tapped, scrolled or typed in the last minute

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

// ---- is the person active? Only the time of the last input is kept, in memory; nothing is recorded about what was done.
let lastInput = Date.now();
let inputBound = false;
function bindInput(): void {
  if (inputBound) return;
  inputBound = true;
  const mark = (): void => { lastInput = Date.now(); };
  for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) window.addEventListener(ev, mark, { passive: true, capture: true });
}
const isActive = (): boolean => document.visibilityState === 'visible' && Date.now() - lastInput < ACTIVE_MS;

// ---- usage counters, filled by extras/usage.ts and sent with the next beat
const pendingEv: Record<string, number> = {};
const pendingSt: Record<string, number> = {};
const addTo = (o: Record<string, number>, k: string, cap: number): void => { if (k in o || Object.keys(o).length < cap) o[k] = (o[k] || 0) + 1; };

/** Counts one usage event (a name of letters, digits and underscores). Only counted while the statistics are on and running. */
export function track(name: string): void {
  if (!started || !statsEnabled() || !/^[a-z0-9_]{2,40}$/.test(name)) return;
  addTo(pendingEv, name, 40);
}
/** Counts that a structure (its Latin name) was looked at. */
export function trackStructure(latin: string): void {
  if (!started || !statsEnabled() || latin.length < 2 || latin.length > 60) return;
  addTo(pendingSt, latin, 30);
}
function takePending(): { ev?: Record<string, number>; st?: Record<string, number>; es?: Record<string, number> } {
  const out: { ev?: Record<string, number>; st?: Record<string, number>; es?: Record<string, number> } = {};
  for (const [key, src] of [['ev', pendingEv], ['st', pendingSt]] as const) {
    if (Object.keys(src).length) { out[key] = { ...src }; for (const k of Object.keys(src)) delete src[k]; }
  }
  return out;
}

/** Count only known error categories; never send raw error messages, addresses or UI text. */
export function trackError(e: Record<string, string>): void {
  if (['res', 'js', 'promise', 'csp', 'model', 'net'].includes(e.k ?? '')) track('err_' + e.k);
}

/** Where the visitor came from, as a class. */
function referrer(): string {
  const rf = document.referrer;
  if (!rf) return 'direct';
  try {
    const h = new URL(rf).hostname.replace(/^www\./, '');
    if (h === location.hostname) return 'direct';
    if (h === 'github.com' || h.endsWith('.github.io') || h.endsWith('github.com')) return 'github';
    if (/(^|\.)google\./.test(h)) return 'google';
    if (/(^|\.)bing\./.test(h)) return 'bing';
    if (/duckduckgo\./.test(h)) return 'duckduckgo';
    if (/(facebook|instagram|twitter|(^|\.)x\.com|t\.co|reddit|whatsapp|telegram|linkedin|tiktok|youtube|discord|snapchat)/.test(h)) return 'social';
    return 'other';
  } catch { return 'other'; }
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
    out.streak = ov.streak <= 0 ? 's0' : ov.streak <= 2 ? 's1_2' : ov.streak <= 6 ? 's3_6' : ov.streak <= 29 ? 's7_29' : 's30';
    const goal = getGoal();
    out.goal = goal < 5 ? 'g1_4' : goal === 5 ? 'g5' : goal < 20 ? 'g6_19' : 'g20';
    // settings that were chosen in the app
    const st = (() => { try { return JSON.parse(read('osteo.settings') || '{}') as { nameDisplay?: string; accent?: string; preloadAll?: boolean }; } catch { return {}; } })();
    out.names = st.nameDisplay === 'latin' || st.nameDisplay === 'english' || st.nameDisplay === 'dutch' ? st.nameDisplay : 'both';
    if (st.accent) out.accent = st.accent;
    out.preload = st.preloadAll ? 'yes' : 'no';
    // the screen and the system
    out.orient = window.innerHeight > window.innerWidth ? 'portrait' : 'landscape';
    out.touch = navigator.maxTouchPoints > 0 ? 'yes' : 'no';
    out.scheme = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    out.motion = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'yes' : 'no';
    const bl = (navigator.language || '').slice(0, 2).toLowerCase();
    if (/^[a-z]{2}$/.test(bl)) out.blang = bl;
    const off = -new Date().getTimezoneOffset() / 60;
    out.tz = 'z' + (off < 0 ? 'm' : 'p') + Math.abs(Math.trunc(off)) + (Math.abs(off % 1) >= 0.25 ? 'h' : '');
    out.ref = referrer();
    const nt = (performance.getEntriesByType?.('navigation')?.[0] ?? null) as PerformanceNavigationTiming | null;
    const ms = nt ? nt.domContentLoadedEventEnd : 0;
    if (ms > 0) out.load = ms < 1500 ? 'fast' : ms < 5000 ? 'ok' : 'slow';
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

export function statsEnabled(): boolean { return read(K_STATS) === '1' && read('osteo.owner') !== '1'; }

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
      body: JSON.stringify({ sid, first, act: isActive(), platform: platform(), device: device(), theme: theme(), lang, version: VERSION, ...(first ? classes() : {}), ...takePending() }),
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
  for (const o of [pendingEv, pendingSt]) for (const k of Object.keys(o)) delete o[k];
}

function startStats(): void {
  if (started || !statsEnabled()) return;
  started = true;
  bindInput();
  void send(true);
  timer = window.setInterval(() => { if (document.visibilityState === 'visible') void send(false); }, BEAT_MS);
  void import('./extras/usage').then((m) => m.startUsage()).catch(() => undefined);
  void import('./extras/insight').then((m) => m.startInsight()).catch(() => undefined);
}

// ---------------------------------------------------------------- what Settings, Profile uses

export function setStatsEnabled(on: boolean): void {
  document.querySelector('.osp-note')?.remove();
  if (on) { write(K_STATS, '1'); startStats(); } else { write(K_STATS, '0'); stopStats(); }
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

/** Says that anonymous statistics are shared and where to turn that off. "Do not share" switches them off at once, OK closes the notice, and it closes by itself after 15 seconds (the statistics then stay on). */
function showNotice(): void {
  if (read('osteo.owner') === '1' || read(K_NOTICE) === '1' || document.querySelector('.osp-note')) return;
  write(K_NOTICE, '1');
  if (!document.getElementById('osp-css')) {
    const s = document.createElement('style');
    s.id = 'osp-css';
    s.textContent = '.osp-note{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 16px);transform:translateX(-50%);z-index:2000;box-sizing:border-box;display:flex;flex-wrap:wrap;align-items:center;gap:var(--ui-gap, 8px);width:max-content;max-width:min(440px,calc(100vw - 24px));padding:10px 10px 10px 16px;border-radius:var(--ui-radius-lg, 12px);border:1px solid var(--line);background:var(--bg);color:var(--text);box-shadow:var(--vs-elev-2);font:inherit;text-align:left}'
      + '.osp-note span{flex:1 1 100%;min-width:0}'
      + '.osp-note span+button{margin-left:auto}'
      + '.osp-note button{flex:none;align-self:center;min-width:56px;border:0;border-radius:var(--ui-radius-md, 8px);padding:10px 14px;font:inherit;line-height:1.2;cursor:pointer;background:var(--fill);color:var(--text)}';
    document.head.appendChild(s);
  }
  const box = document.createElement('div');
  box.className = 'osp-note';
  box.setAttribute('role', 'status');
  const msg = document.createElement('span');
  msg.textContent = T('Vesalio deelt anonieme gebruiksstatistieken om de app te verbeteren. Je kunt dit altijd uitzetten in Instellingen, Gegevens.', 'Vesalio shares anonymous usage statistics to improve the app. You can turn this off at any time in Settings, Data.');
  const no = document.createElement('button');
  no.type = 'button';
  no.textContent = T('Niet delen', 'Do not share');
  const ok = document.createElement('button');
  ok.type = 'button';
  ok.textContent = 'OK';
  const close = (): void => { window.clearTimeout(gone); box.remove(); };
  const gone = window.setTimeout(() => box.remove(), NOTICE_MS);
  no.addEventListener('click', () => { window.clearTimeout(gone); setStatsEnabled(false); });
  ok.addEventListener('click', close);
  box.append(msg, no, ok);
  document.body.appendChild(box);
}

/** Runs once the welcome dialog (language, theme, colour) is gone, at the latest after 30 seconds. */
function whenCalm(run: () => void): void {
  const t0 = Date.now();
  const tick = (): void => { if (!document.querySelector('.modal-backdrop') || Date.now() - t0 > 30000) run(); else window.setTimeout(tick, 1500); };
  window.setTimeout(tick, 1200);
}

export function startProfile(): void {
  erase(K_OLD_NAME); // no names are kept any more
  // the owner's own browser is not counted: add ?owner=1 to the address once (?owner=0 puts it back)
  try { const q = new URLSearchParams(location.search).get('owner'); if (q === '1') write('osteo.owner', '1'); else if (q === '0') erase('osteo.owner'); } catch { /* no address bar */ }
  if (!read(K_FIRST)) write(K_FIRST, String(Date.now()));
  write(K_VISITS, String((Number(read(K_VISITS)) || 0) + 1));
  bindInput();
  // what is new, the keyboard overview, notes and pins (works with the statistics off as well)
  void import('./extras/v18').then((m) => m.startV18()).catch(() => undefined);
  const go = (): void => {
    if (statsEnabled()) startStats();
    // first visit: switched on together with the notice, so nothing is sent before the notice is shown; a choice made in the notice or in Settings ('0') is never overridden
    else if (read(K_STATS) === null && read('osteo.owner') !== '1') whenCalm(() => { write(K_STATS, '1'); startStats(); showNotice(); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true });
  else go();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && started) void send(false); });
  window.addEventListener('focus', () => { if (started) void send(false); });
}

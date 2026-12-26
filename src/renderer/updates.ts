// Looks for a newer version every 90 seconds and tells the user once per new version.
// Site: version.json next to the page holds the id of the newest build; when it differs from the id this page was built with, you can reload.
//   With your consent (a tick box in the message, or Extra > Offline use) the site also loads the new version by itself at a quiet moment: after 45 seconds without clicks or keys,
//   with no window or tool open, and with a short message first. Your session is saved every few seconds, notes and pins are saved on every change, so nothing is lost. Off by default.
// Apps (iPhone, Android, Windows): the app compares its own version number with the one in the site's version.json (app.config.json is the source of both) and asks you to install the update.
// Closing the message is remembered per new version, so it only comes back when there is a newer one again.

declare const __OSTEO_BUILD__: string | undefined;
declare const __OSTEO_APP__: string | undefined;

const SITE = 'https://pwndatomic.github.io/Vesalio-Old/';
const K_DISMISSED = 'osteo.update.dismissed';
const K_AUTO = 'osteo.update.auto'; // '1' = the user allowed automatic updating on the site
const K_AUTO_TRY = 'osteo.update.autotry'; // build id and time of the last automatic reload (prevents a loop)
const EVERY_MS = 90000;
const IDLE_MS = 45000;

const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string): void => { try { localStorage.setItem(k, v); } catch { /* storage not available */ } };
const erase = (k: string): void => { try { localStorage.removeItem(k); } catch { /* storage not available */ } };
const nl = (): boolean => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');
const T = (a: string, b: string): string => (nl() ? a : b);

function kind(): 'web' | 'app' {
  const ua = navigator.userAgent || '';
  if (ua.includes('Electron')) return 'app'; // the Windows app
  if (location.protocol === 'capacitor:') return 'app';
  if (location.hostname === 'localhost' && /Android/i.test(ua)) return 'app';
  return 'web';
}

function newerVersion(a: string, b: string): boolean {
  const pa = a.split('.').map((x) => parseInt(x, 10) || 0), pb = b.split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] || 0, y = pb[i] || 0;
    if (x !== y) return x > y;
  }
  return false;
}

// ---- idle time (only the time of the last input is kept)
let lastInput = Date.now();
let bound = false;
function bindInput(): void {
  if (bound) return;
  bound = true;
  const mark = (): void => { lastInput = Date.now(); };
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) window.addEventListener(ev, mark, { passive: true, capture: true });
}

function showBanner(latest: string, app: boolean, version: string): void {
  if (document.querySelector('.osu-note')) return;
  if (!document.getElementById('osu-css')) {
    const s = document.createElement('style');
    s.id = 'osu-css';
    s.textContent = '.osu-note{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 14px);transform:translateX(-50%);z-index:2500;display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:center;max-width:min(560px,calc(100vw - 24px));padding:10px 14px;border-radius:14px;border:1px solid #2a3446;background:#1b2230;color:#e8edf5;box-shadow:0 10px 30px rgba(0,0,0,.4);font:13px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}'
      + 'html[data-theme=light] .osu-note{background:#fffaf0;color:#2b2a27;border-color:#e3d9c6}'
      + '.osu-note button{border:0;border-radius:9px;padding:7px 14px;font:600 13px system-ui,sans-serif;cursor:pointer;background:rgba(127,127,127,.25);color:inherit}'
      + '.osu-note button.osu-main{background:#59d2e0;color:#0b1220}'
      + '.osu-note label{flex-basis:100%;text-align:center;font-size:12px;opacity:.85;cursor:pointer}';
    document.head.appendChild(s);
  }
  const box = document.createElement('div');
  box.className = 'osu-note';
  box.setAttribute('role', 'status');
  const msg = document.createElement('span');
  msg.textContent = app
    ? T('Er is een nieuwe versie van Vesalio (' + version + '). Werk de app bij om alles te krijgen.', 'A new version of Vesalio is available (' + version + '). Update the app to get everything.')
    : T('Er is een nieuwe versie van Vesalio. Herlaad de pagina om hem te gebruiken.', 'A new version of Vesalio is available. Reload the page to use it.');
  const later = document.createElement('button');
  later.type = 'button';
  later.textContent = app ? T('Sluiten', 'Close') : T('Later', 'Later');
  later.addEventListener('click', () => { write(K_DISMISSED, latest); box.remove(); });
  box.appendChild(msg);
  if (!app) {
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'osu-main';
    go.textContent = T('Herladen', 'Reload');
    go.addEventListener('click', () => { write(K_DISMISSED, latest); location.reload(); });
    box.appendChild(go);
  }
  box.appendChild(later);
  if (!app) {
    const lab = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.addEventListener('change', () => { if (cb.checked) { write(K_AUTO, '1'); scheduleAuto(latest); } else erase(K_AUTO); });
    lab.append(cb, document.createTextNode(' ' + T('Voortaan automatisch bijwerken als ik even niets doe', 'From now on update automatically when I am idle for a moment')));
    box.appendChild(lab);
  }
  document.body.appendChild(box);
}

let autoTimer = 0;
/** With consent: reloads at a quiet moment. Never twice for the same build within ten minutes. */
function scheduleAuto(latest: string): void {
  if (autoTimer || read(K_AUTO) !== '1') return;
  const tried = (read(K_AUTO_TRY) || '').split('|');
  if (tried[0] === latest && Date.now() - Number(tried[1] || 0) < 600000) return;
  bindInput();
  autoTimer = window.setInterval(() => {
    if (read(K_AUTO) !== '1') { window.clearInterval(autoTimer); autoTimer = 0; return; }
    if (document.visibilityState !== 'visible' || Date.now() - lastInput < IDLE_MS) return;
    if (document.querySelector('.modal-backdrop, .ex18-back, .ex18-pop, .ex18-bar, .ex-ruler-chip, .ex-drawbar, textarea:focus, input:focus')) return;
    window.clearInterval(autoTimer); autoTimer = 0;
    write(K_AUTO_TRY, latest + '|' + Date.now());
    const note = document.createElement('div');
    note.className = 'ex18-toast';
    note.setAttribute('role', 'status');
    note.textContent = T('Vesalio wordt bijgewerkt naar de nieuwste versie...', 'Vesalio is updating to the newest version...');
    document.body.appendChild(note);
    window.setTimeout(() => location.reload(), 2500);
  }, 5000);
}

async function check(): Promise<void> {
  const k = kind();
  try {
    const res = await fetch((k === 'app' ? SITE : '') + 'version.json?t=' + Date.now(), { cache: 'no-store', credentials: 'omit' });
    if (!res.ok) return;
    const v = (await res.json()) as { build?: string; app?: string };
    if (k === 'app') {
      const mine = typeof __OSTEO_APP__ === 'string' ? __OSTEO_APP__ : '';
      if (!v.app || !mine || !newerVersion(v.app, mine)) return;
      const latest = 'app-' + v.app;
      if (read(K_DISMISSED) === latest) return;
      showBanner(latest, true, v.app);
    } else {
      const mine = typeof __OSTEO_BUILD__ === 'string' ? __OSTEO_BUILD__ : 'dev';
      const latest = String(v.build || '');
      if (!latest || mine === 'dev' || latest === mine) return;
      if (read(K_AUTO) === '1') { scheduleAuto(latest); return; }
      if (read(K_DISMISSED) === latest) return;
      showBanner(latest, false, '');
    }
  } catch { /* offline or no version file: try again later */ }
}

export function startUpdates(): void {
  window.setTimeout(() => { void check(); }, 8000);
  window.setInterval(() => { if (document.visibilityState === 'visible') void check(); }, EVERY_MS);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void check(); });
}

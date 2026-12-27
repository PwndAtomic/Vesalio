// Looks for a newer version every 90 seconds and tells the user once per new version.
// Site: version.json next to the page holds the id of the newest build; when it differs from the id this page was built with, you can reload.
//   With your consent (a tick box in the message, or Extra > Offline use) the site also loads the new version by itself at a quiet moment: after 45 seconds without clicks or keys,
//   with no window or tool open, and with a short message first. Your session is saved every few seconds, notes and pins are saved on every change, so nothing is lost. Off by default.
// Apps (iPhone, Android, Windows): the app compares its own version number with the one in the site's version.json (app.config.json is the source of both) and shows a message.
//   Windows (installer): "Update now" downloads the new installer, then "Restart and install" installs it (desktop/main.cjs, electron-updater). The portable build opens the download page.
//   Android: "Download and install" fetches the APK of that release, checks its checksum and opens the Android installer, where you confirm (scripts/android/UpdaterPlugin.java).
//   iPhone: only the message (the app is not signed by Apple; install the new file again).
//   Nothing is downloaded or installed before the user taps a button. Closing the message is remembered per new version.

declare const __OSTEO_BUILD__: string | undefined;
declare const __OSTEO_APP__: string | undefined;

const SITE = 'https://pwndatomic.github.io/Vesalio/';
const RELEASES = 'https://github.com/PwndAtomic/Vesalio/releases/latest';
const API = 'https://api.github.com/repos/PwndAtomic/Vesalio/releases/tags/';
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

function injectCss(): void {
  if (document.getElementById('osu-css')) return;
  const s = document.createElement('style');
  s.id = 'osu-css';
  s.textContent = '.osu-note{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 14px);transform:translateX(-50%);z-index:2500;display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:center;max-width:min(560px,calc(100vw - 24px));padding:10px 14px;border-radius:14px;border:1px solid #2a3446;background:#1b2230;color:#e8edf5;box-shadow:0 10px 30px rgba(0,0,0,.4);font:13px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}'
    + 'html[data-theme=light] .osu-note{background:#fffaf0;color:#2b2a27;border-color:#e3d9c6}'
    + '.osu-note button{border:0;border-radius:9px;padding:7px 14px;font:600 13px system-ui,sans-serif;cursor:pointer;background:rgba(127,127,127,.25);color:inherit}'
    + '.osu-note button:disabled{opacity:.55;cursor:default}'
    + '.osu-note button.osu-main{background:#59d2e0;color:#0b1220}'
    + '.osu-note label{flex-basis:100%;text-align:center;font-size:12px;opacity:.85;cursor:pointer}';
  document.head.appendChild(s);
}

// ---------------------------------------------------------------- the website
function showWebBanner(latest: string): void {
  if (document.querySelector('.osu-note')) return;
  injectCss();
  const box = document.createElement('div');
  box.className = 'osu-note';
  box.setAttribute('role', 'status');
  const msg = document.createElement('span');
  msg.textContent = T('Er is een nieuwe versie van Vesalio. Herlaad de pagina om hem te gebruiken.', 'A new version of Vesalio is available. Reload the page to use it.');
  const later = document.createElement('button');
  later.type = 'button';
  later.textContent = T('Later', 'Later');
  later.addEventListener('click', () => { write(K_DISMISSED, latest); box.remove(); });
  box.appendChild(msg);
  const go = document.createElement('button');
  go.type = 'button';
  go.className = 'osu-main';
  go.textContent = T('Herladen', 'Reload');
  go.addEventListener('click', () => { write(K_DISMISSED, latest); location.reload(); });
  box.append(go, later);
  const lab = document.createElement('label');
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.addEventListener('change', () => { if (cb.checked) { write(K_AUTO, '1'); scheduleAuto(latest); } else erase(K_AUTO); });
  lab.append(cb, document.createTextNode(' ' + T('Voortaan automatisch bijwerken als ik even niets doe', 'From now on update automatically when I am idle for a moment')));
  box.appendChild(lab);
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
    if (document.querySelector('[data-study-active="true"], [role="dialog"], .modal-backdrop, .ex18-back, .ex18-pop, .ex18-bar, .ex-ruler-chip, .ex-drawbar, textarea:focus, input:focus')) return;
    window.clearInterval(autoTimer); autoTimer = 0;
    write(K_AUTO_TRY, latest + '|' + Date.now());
    const note = document.createElement('div');
    note.className = 'ex18-toast';
    note.setAttribute('role', 'status');
    note.textContent = T('Vesalio wordt bijgewerkt naar de nieuwste versie...', 'Vesalio is updating to the newest version...');
    document.body.appendChild(note);
    window.setTimeout(() => {
      if (read(K_AUTO) === '1' && document.visibilityState === 'visible' && Date.now() - lastInput >= IDLE_MS && !document.querySelector('[data-study-active="true"], [role="dialog"], .modal-backdrop, .ex18-back, .ex18-pop, .ex18-bar, .ex-ruler-chip, .ex-drawbar, textarea:focus, input:focus')) location.reload();
      else { note.remove(); erase(K_AUTO_TRY); scheduleAuto(latest); }
    }, 2500);
  }, 5000);
}

// ---------------------------------------------------------------- the apps
/* eslint-disable @typescript-eslint/no-explicit-any */
type Mode = 'windows' | 'portable' | 'android' | 'other';
async function detectMode(): Promise<Mode> {
  const w = window as any;
  if (w.vesalioUpdater) {
    try { const i = await w.vesalioUpdater.info(); return i && i.available ? 'windows' : 'portable'; } catch { return 'portable'; }
  }
  if (w.Capacitor?.getPlatform?.() === 'android' && w.Capacitor?.Plugins?.Updater) return 'android';
  return 'other';
}

async function showAppBanner(latest: string, version: string): Promise<void> {
  if (document.querySelector('.osu-note')) return;
  injectCss();
  const mode = await detectMode();
  if (document.querySelector('.osu-note')) return;
  const w = window as any;
  const box = document.createElement('div');
  box.className = 'osu-note';
  box.setAttribute('role', 'status');
  const msg = document.createElement('span');
  msg.textContent = T('Er is een nieuwe versie van Vesalio (' + version + ').', 'A new version of Vesalio is available (' + version + ').');
  const main = document.createElement('button');
  main.type = 'button';
  main.className = 'osu-main';
  const later = document.createElement('button');
  later.type = 'button';
  later.textContent = T('Sluiten', 'Close');
  let cleanup: (() => void) | null = null;
  later.addEventListener('click', () => { cleanup?.(); write(K_DISMISSED, latest); box.remove(); });
  box.append(msg);

  const openPage = (): void => { window.open(RELEASES, '_blank'); };
  const toPage = (text: string): void => { msg.textContent = text; main.disabled = false; main.textContent = T('Downloadpagina', 'Download page'); main.onclick = openPage; };

  if (mode === 'windows') {
    main.textContent = T('Nu bijwerken', 'Update now');
    let off: (() => void) | null = null;
    cleanup = () => off?.();
    main.onclick = () => {
      main.disabled = true;
      msg.textContent = T('Nieuwe versie zoeken...', 'Looking for the new version...');
      off?.();
      off = w.vesalioUpdater.onState((s: { state: string; percent?: number; error?: string }) => {
        if (s.state === 'checking') msg.textContent = T('Nieuwe versie zoeken...', 'Looking for the new version...');
        else if (s.state === 'downloading') msg.textContent = T('Downloaden: ', 'Downloading: ') + (s.percent ?? 0) + '%';
        else if (s.state === 'none') { msg.textContent = T('Je hebt al de nieuwste versie.', 'You already have the newest version.'); main.remove(); }
        else if (s.state === 'ready') {
          msg.textContent = T('Klaar om te installeren. Vesalio sluit even af en start daarna vanzelf weer. Je instellingen, notities en pins blijven bewaard.', 'Ready to install. Vesalio closes for a moment and starts again by itself. Your settings, notes and pins are kept.');
          main.disabled = false; main.textContent = T('Herstarten en installeren', 'Restart and install');
          main.onclick = () => { main.disabled = true; void w.vesalioUpdater.install(); };
        } else if (s.state === 'error') toPage(T('Bijwerken lukt niet vanuit de app (' + (s.error ?? '') + '). Je kunt de nieuwe versie ook zelf downloaden.', 'Updating from the app does not work (' + (s.error ?? '') + '). You can also download the new version yourself.'));
      });
      void w.vesalioUpdater.start();
    };
    box.append(main, later);
  } else if (mode === 'portable') {
    msg.textContent = T('Er is een nieuwe versie van Vesalio (' + version + '). De losse (portable) versie kan zichzelf niet bijwerken: download de nieuwe.', 'A new version of Vesalio is available (' + version + '). The portable version cannot update itself: download the new one.');
    main.textContent = T('Downloadpagina', 'Download page');
    main.onclick = openPage;
    box.append(main, later);
  } else if (mode === 'android') {
    const P = w.Capacitor.Plugins.Updater;
    main.textContent = T('Downloaden en installeren', 'Download and install');
    const fail = (text: string): void => toPage(T('Bijwerken lukt niet vanuit de app (' + text + '). Je kunt de nieuwe versie ook zelf downloaden.', 'Updating from the app does not work (' + text + '). You can also download the new version yourself.'));
    main.onclick = () => {
      main.disabled = true;
      msg.textContent = T('Het bestand zoeken...', 'Looking for the file...');
      void (async () => {
        try {
          const r = await fetch(API + 'v' + encodeURIComponent(version), { headers: { Accept: 'application/vnd.github+json' } });
          if (!r.ok) throw new Error('HTTP ' + r.status);
          const rel = (await r.json()) as { assets?: { name: string; browser_download_url: string; digest?: string }[] };
          const a = (rel.assets || []).find((x) => x.name === 'Vesalio-' + version + '.apk');
          if (!a) { msg.textContent = T('De Android-versie ' + version + ' staat er nog niet. Probeer het later opnieuw.', 'The Android version ' + version + ' is not there yet. Try again later.'); main.disabled = false; return; }
          const sha = String(a.digest || '').replace(/^sha256:/, '');
          if (!/^[0-9a-f]{64}$/i.test(sha)) { fail(T('het bestand kan niet gecontroleerd worden', 'the file cannot be checked')); return; }
          await P.download({ url: a.browser_download_url, sha256: sha });
          if (!box.isConnected) return;
          const poll = window.setInterval(() => {
            void (async () => {
              try {
                const s = (await P.status()) as { state: string; done: number; total: number; error: string };
                if (s.state === 'downloading') msg.textContent = T('Downloaden: ', 'Downloading: ') + (s.total > 0 ? Math.round((s.done / s.total) * 100) + '%' : Math.round(s.done / 1048576) + ' MB');
                else if (s.state === 'ready') {
                  window.clearInterval(poll);
                  msg.textContent = T('Gedownload en gecontroleerd. Tik op Installeren en bevestig in het venster van Android.', 'Downloaded and checked. Tap Install and confirm in the Android window.');
                  main.disabled = false; main.textContent = T('Installeren', 'Install');
                  main.onclick = () => {
                    void P.install().then((o: { needsPermission?: boolean }) => {
                      if (o && o.needsPermission) msg.textContent = T('Sta eerst "Installeren van onbekende apps" toe voor Vesalio, ga terug naar de app en tik opnieuw op Installeren.', 'First allow "Install unknown apps" for Vesalio, go back to the app and tap Install again.');
                    }).catch((e: unknown) => fail(String(e)));
                  };
                } else if (s.state === 'error') { window.clearInterval(poll); fail(s.error || 'error'); }
              } catch (e) { window.clearInterval(poll); fail(String(e)); }
            })();
          }, 700);
          cleanup = () => window.clearInterval(poll);
        } catch (e) { fail(e instanceof Error ? e.message : String(e)); }
      })();
    };
    box.append(main, later);
  } else {
    msg.textContent = T('Er is een nieuwe versie van Vesalio (' + version + '). Werk de app bij om alles te krijgen.', 'A new version of Vesalio is available (' + version + '). Update the app to get everything.');
    box.append(later);
  }
  document.body.appendChild(box);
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
      await showAppBanner(latest, v.app);
    } else {
      const mine = typeof __OSTEO_BUILD__ === 'string' ? __OSTEO_BUILD__ : 'dev';
      const latest = String(v.build || '');
      if (!latest || mine === 'dev' || latest === mine) return;
      if (read(K_AUTO) === '1') { scheduleAuto(latest); return; }
      if (read(K_DISMISSED) === latest) return;
      showWebBanner(latest);
    }
  } catch { /* offline or no version file: try again later */ }
}

export function startUpdates(): void {
  window.setTimeout(() => { void check(); }, 8000);
  window.setInterval(() => { if (document.visibilityState === 'visible') void check(); }, EVERY_MS);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void check(); });
}

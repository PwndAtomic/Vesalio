// Offline use of the website (not in the apps: they carry everything themselves).
// - A small chip and a message when the connection is gone: what was opened before still works, a model that was never opened cannot be fetched.
// - A window (Extra menu, Alt+O): how much is saved, a button that saves ALL models for offline use (with progress and a stop button), and a button that clears the saved models.
// - The switch for updating automatically at a quiet moment (needs your consent; off by default). See updates.ts.
// The cache is the one that public/sw.js uses (vesalio-models-<rev>); the page reads and fills it directly, so the service worker file does not change.
import { el, toast, modal, T } from './ui18';

const K_AUTO = 'osteo.update.auto';
const scope = new URL('./', document.baseURI).href;
const PREFIX = 'vesalio:' + scope + ':models-';

export function offlineSupported(): boolean {
  return 'serviceWorker' in navigator && 'caches' in window && location.protocol === 'https:' && !navigator.userAgent.includes('Electron');
}

interface Manifest { files: string[]; rev: string }
async function manifest(): Promise<Manifest | null> {
  try {
    const r = await fetch(new URL('models/manifest.json', document.baseURI).href, { cache: 'no-store' });
    if (!r.ok) return null;
    const j = (await r.json()) as { files?: unknown; rev?: unknown };
    if (typeof j.rev !== 'string' || !/^[a-f0-9]{12}$/.test(j.rev) || !Array.isArray(j.files)) return null;
    return { files: [...new Set(j.files.filter((f): f is string => typeof f === 'string' && /^models\/[\w./ -]+\.glb$/i.test(f) && !f.split('/').includes('..')))], rev: j.rev };
  } catch { return null; }
}
async function savedCount(mf: Manifest | null): Promise<number> {
  try {
    if (!mf) return 0;
    const cache = await caches.open(PREFIX + mf.rev);
    const keys = new Set((await cache.keys()).map((r) => r.url));
    const legacy = 'vesalio-models-' + mf.rev;
    if ((await caches.keys()).includes(legacy)) for (const r of await (await caches.open(legacy)).keys()) keys.add(r.url);
    return mf.files.filter((f) => keys.has(new URL(f, document.baseURI).href)).length;
  } catch { return 0; }
}
const mb = (n: number): string => (n >= 1073741824 ? (n / 1073741824).toFixed(1) + ' GB' : Math.round(n / 1048576) + ' MB');

let chip: HTMLButtonElement | null = null;
function showChip(): void {
  if (chip?.isConnected) return;
  chip = el('button', 'ex18-offline', T('Offline: opgeslagen onderdelen werken', 'Offline: saved parts still work'));
  chip.type = 'button';
  chip.addEventListener('click', () => { void showOfflineModal(); });
  document.body.appendChild(chip);
}
export function startOfflineWatch(): void {
  if (!offlineSupported()) return;
  const off = (): void => { showChip(); toast(T('Je bent offline. Wat je eerder opende werkt nog; lagen die nog nooit zijn geladen kunnen nu niet worden geopend.', 'You are offline. What you opened before still works; layers that were never loaded cannot be opened now.')); };
  const on = (): void => { chip?.remove(); chip = null; toast(T('Weer online.', 'Back online.')); };
  window.addEventListener('offline', off);
  window.addEventListener('online', on);
  if (!navigator.onLine) showChip();
}

export async function showOfflineModal(): Promise<void> {
  if (!offlineSupported()) { toast(T('Offline gebruik is er alleen op de website; de apps hebben alles al bij zich.', 'Offline use is for the website only; the apps already carry everything.')); return; }
  const mf = await manifest();
  const saved = await savedCount(mf);
  let usage = 0, quota = 0;
  try { const est = await navigator.storage?.estimate?.(); usage = est?.usage ?? 0; quota = est?.quota ?? 0; } catch { /* unknown */ }
  let abort: AbortController | null = null;
  modal(T('Offline gebruik', 'Offline use'), (body, foot, close) => {
    const grid = el('div', 'ex18-status');
    const row = (a: string, b: string): HTMLElement => { grid.appendChild(el('b', '', a)); const v = el('span', '', b); grid.appendChild(v); return v; };
    row(T('Verbinding', 'Connection'), navigator.onLine ? T('online', 'online') : T('offline', 'offline'));
    row(T('Offline-geheugen', 'Offline storage'), navigator.serviceWorker.controller ? T('actief', 'active') : T('nog niet actief (herlaad de pagina een keer)', 'not active yet (reload the page once)'));
    const savedEl = row(T('Modellen opgeslagen', 'Models saved'), mf ? saved + ' / ' + mf.files.length : '–');
    row(T('Ruimte in gebruik door deze site', 'Space used by this site'), usage ? mb(usage) + (quota ? ' / ' + mb(quota) : '') : '-');
    body.appendChild(grid);
    body.appendChild(el('p', '', T('De pagina en de gegevens worden vanzelf bewaard. De 3D-modellen worden bewaard zodra je ze opent. Met de knop hieronder haal je ze allemaal in een keer binnen, zodat alles ook zonder internet werkt.', 'The page and the data are saved automatically. The 3D models are saved once you open them. The button below fetches all of them at once, so everything also works without internet.')));

    const msg = el('p', '', ''); msg.setAttribute('role', 'status');
    const barWrap = el('div', 'ex18-bar-progress'); const bar = el('i'); barWrap.appendChild(bar); barWrap.hidden = true;

    const all = el('button', 'ex18-btn primary', T('Alles opslaan voor offline gebruik', 'Save everything for offline use')); all.type = 'button';
    let armed = false;
    all.addEventListener('click', () => {
      if (abort) { abort.abort(); return; }
      if (!navigator.serviceWorker.controller) { msg.textContent = T('Herlaad de pagina zodra offline-geheugen actief is.', 'Reload the page once offline storage is active.'); return; }
      if (!mf || !mf.files.length) { msg.textContent = T('De lijst met modellen is nu niet te laden. Probeer het later.', 'The model list cannot be loaded now. Try again later.'); return; }
      const cellular = (navigator as Navigator & { connection?: { type?: string; saveData?: boolean } }).connection;
      if (!armed) {
        armed = true;
        msg.textContent = T('Dit kan honderden megabytes zijn' + (cellular?.type === 'cellular' || cellular?.saveData ? ' en je zit op mobiel internet of datasparen' : '') + '. Gebruik bij voorkeur wifi. Klik nog een keer om te starten.', 'This can be hundreds of megabytes' + (cellular?.type === 'cellular' || cellular?.saveData ? ' and you are on mobile data or data saver' : '') + '. Wifi is best. Click once more to start.');
        return;
      }
      armed = false;
      const ctl = new AbortController(); abort = ctl;
      clear.disabled = true;
      all.textContent = T('Stoppen', 'Stop'); barWrap.hidden = false; bar.style.width = '0';
      void (async () => {
        const cache = await caches.open(PREFIX + mf.rev);
        const legacyName = 'vesalio-models-' + mf.rev;
        const legacy = (await caches.keys()).includes(legacyName) ? await caches.open(legacyName) : null;
        const queue = [...mf.files]; const total = queue.length; let done = 0, failed = 0;
        const worker = async (): Promise<void> => {
          while (queue.length && !ctl.signal.aborted) {
            const f = queue.shift()!; const url = new URL(f, document.baseURI).href;
            try { if (!(await cache.match(url)) && !(await legacy?.match(url))) { const res = await fetch(url, { signal: ctl.signal }); if (res.ok && res.status === 200) await cache.put(url, res); else failed++; } }
            catch { if (ctl.signal.aborted) return; failed++; }
            done++; bar.style.width = Math.round((done / total) * 100) + '%'; msg.textContent = done + ' / ' + total;
          }
        };
        await Promise.all([worker(), worker(), worker()]);
        abort = null; clear.disabled = false; all.textContent = T('Alles opslaan voor offline gebruik', 'Save everything for offline use');
        savedEl.textContent = (await savedCount(mf)) + ' / ' + total;
        msg.textContent = ctl.signal.aborted ? T('Gestopt. Wat al binnen is blijft bewaard.', 'Stopped. What is already saved stays.') : failed ? T('Klaar, maar ' + failed + ' bestanden zijn niet gelukt. Probeer het nog een keer.', 'Done, but ' + failed + ' files failed. Try again.') : T('Klaar: alles is opgeslagen.', 'Done: everything is saved.');
      })().catch(() => { abort = null; clear.disabled = false; all.textContent = T('Alles opslaan voor offline gebruik', 'Save everything for offline use'); msg.textContent = T('Opslaan mislukt. Controleer beschikbare opslagruimte.', 'Saving failed. Check available storage.'); });
    });

    const clear = el('button', 'ex18-btn danger', T('Opgeslagen modellen wissen', 'Clear saved models')); clear.type = 'button';
    let sure = false;
    clear.addEventListener('click', () => {
      if (abort) return;
      if (!sure) { sure = true; clear.textContent = T('Zeker weten? Klik nog een keer', 'Sure? Click again'); window.setTimeout(() => { sure = false; clear.textContent = T('Opgeslagen modellen wissen', 'Clear saved models'); }, 5000); return; }
      sure = false;
      void (async () => {
        for (const name of await caches.keys()) {
          if (name.startsWith(PREFIX)) await caches.delete(name);
          else if (name.startsWith('vesalio-models-')) {
            const legacy = await caches.open(name);
            for (const req of await legacy.keys()) if (req.url.startsWith(scope)) await legacy.delete(req);
          }
        }
        savedEl.textContent = '0' + (mf?.files.length ? ' / ' + mf.files.length : '');
        clear.textContent = T('Opgeslagen modellen wissen', 'Clear saved models');
        msg.textContent = T('Gewist. Je notities, pins en instellingen blijven bewaard; de modellen worden opnieuw opgehaald als je ze opent.', 'Cleared. Your notes, pins and settings stay; the models are fetched again when you open them.');
      })().catch(() => { msg.textContent = T('Wissen mislukt.', 'Clearing failed.'); });
    });
    const row2 = el('div', 'ex18-row'); row2.append(all, clear);
    body.append(row2, barWrap, msg);

    // update at a quiet moment, only when you say so
    const lab = el('label'); const cb = el('input'); cb.type = 'checkbox';
    try { cb.checked = localStorage.getItem(K_AUTO) === '1'; } catch { /* ignore */ }
    cb.addEventListener('change', () => { try { if (cb.checked) localStorage.setItem(K_AUTO, '1'); else localStorage.removeItem(K_AUTO); } catch { /* ignore */ } });
    lab.append(cb, document.createTextNode(' ' + T('Nieuwe versies automatisch laden zodra ik even niets doe (mag altijd uit)', 'Load new versions automatically when I am idle for a moment (can be turned off any time)')));
    body.appendChild(el('h3', '', T('Bijwerken', 'Updating')));
    body.appendChild(lab);

    const ok = el('button', 'ex18-btn primary', T('Sluiten', 'Close')); ok.type = 'button'; ok.addEventListener('click', close);
    foot.append(el('span', ''), ok);
  }, false, () => { abort?.abort(); });
}

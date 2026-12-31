// Offline use of the website (not in the apps: they carry everything themselves).
// - A small chip and a message when the connection is gone: what was opened before still works, a model that was never opened cannot be fetched.
// - A window (Extra menu, Alt+O): how much is saved, a button that saves the models of the anatomy model in use for offline use (with progress and a stop button), and a button that clears the saved models.
//   Only the files of the model that is in use are saved (Z-Anatomy or BodyParts3D, see modelSet.ts): the other set is the biggest part of the site and is not downloaded.
// - The switch for updating automatically at a quiet moment (needs your consent; off by default). See updates.ts.
// The cache and the keys are the ones that public/sw.js uses: the cache vesalio-models-v2, a model stored under its address plus ?v=<its own fingerprint> (revs in models/manifest.json).
// The page fills it directly, so the service worker file does not need a message channel. The models may be served from another address (base in models/manifest.json).
import { el, toast, modal, T } from './ui18';
import { activeModelSet, filesForSet } from './modelSet';

const K_AUTO = 'osteo.update.auto';
const MODELS = 'vesalio-models-v2';

export function offlineSupported(): boolean {
  return 'serviceWorker' in navigator && 'caches' in window && location.protocol === 'https:' && !navigator.userAgent.includes('Electron');
}

interface Manifest { files: string[]; rev: string; revs: Record<string, string>; base: string }
async function manifest(): Promise<Manifest | null> {
  try {
    const r = await fetch(new URL('models/manifest.json', document.baseURI).href, { cache: 'no-store' });
    if (!r.ok) return null;
    const j = (await r.json()) as { files?: unknown; rev?: unknown; revs?: unknown; base?: unknown };
    const revs: Record<string, string> = {};
    if (j.revs && typeof j.revs === 'object') for (const [k, v] of Object.entries(j.revs as Record<string, unknown>)) revs[k] = String(v);
    const base = typeof j.base === 'string' && /^https:\/\//.test(j.base) ? (j.base.endsWith('/') ? j.base : j.base + '/') : '';
    return { files: Array.isArray(j.files) ? j.files.map(String) : [], rev: String(j.rev ?? ''), revs, base };
  } catch { return null; }
}
/** The address of a model file: on the model host when the list has one, otherwise next to the page. */
const urlOf = (mf: Manifest, f: string): URL => new URL(f, mf.base || document.baseURI);
/** The key the service worker stores a model under: its address plus its own fingerprint; null when no fingerprint is known (the model is then not saved). */
function keyOf(mf: Manifest, f: string): Request | null {
  const u = urlOf(mf, f);
  const rev = mf.revs[f] ?? (Object.keys(mf.revs).length === 0 ? mf.rev : '');
  return rev ? new Request(u.origin + u.pathname + '?v=' + rev) : null;
}
/** How many of the given model files are saved. */
async function savedCount(mf: Manifest | null, files: string[]): Promise<number> {
  if (!mf) return 0;
  const cache = await caches.open(MODELS);
  let n = 0;
  for (const f of files) { const k = keyOf(mf, f); if (k && (await cache.match(k))) n++; }
  return n;
}
const mb = (n: number): string => (n >= 1073741824 ? (n / 1073741824).toFixed(1) + ' GB' : Math.round(n / 1048576) + ' MB');

let chip: HTMLElement | null = null;
function showChip(): void {
  if (chip?.isConnected) return;
  const b = el('button', 'ex18-offline', T('Offline: opgeslagen onderdelen werken', 'Offline: saved parts still work'));
  b.type = 'button';
  b.addEventListener('click', () => { void showOfflineModal(); });
  document.body.appendChild(b);
  chip = b;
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
  const files = mf ? filesForSet(mf.files, activeModelSet()) : []; // only the model that is in use
  const saved = await savedCount(mf, files);
  let usage = 0, quota = 0;
  try { const est = await navigator.storage?.estimate?.(); usage = est?.usage ?? 0; quota = est?.quota ?? 0; } catch { /* unknown */ }
  let abort: AbortController | null = null;
  modal(T('Offline gebruik', 'Offline use'), (body, foot, close) => {
    const grid = el('div', 'ex18-status');
    const row = (a: string, b: string): HTMLElement => { grid.appendChild(el('b', '', a)); const v = el('span', '', b); grid.appendChild(v); return v; };
    row(T('Verbinding', 'Connection'), navigator.onLine ? T('online', 'online') : T('offline', 'offline'));
    row(T('Offline-geheugen', 'Offline storage'), navigator.serviceWorker.controller ? T('actief', 'active') : T('nog niet actief (herlaad de pagina een keer)', 'not active yet (reload the page once)'));
    const savedEl = row(T('Modellen opgeslagen', 'Models saved'), saved + (files.length ? ' / ' + files.length : ''));
    row(T('Ruimte in gebruik door deze site', 'Space used by this site'), usage ? mb(usage) + (quota ? ' / ' + mb(quota) : '') : '-');
    body.appendChild(grid);
    body.appendChild(el('p', '', T('De pagina en de gegevens worden vanzelf bewaard. De 3D-modellen worden bewaard zodra je ze opent. Met de knop hieronder haal je alle modellen van het anatomiemodel dat je gebruikt in een keer binnen, zodat alles ook zonder internet werkt. Het andere anatomiemodel (Instellingen) wordt niet gedownload.', 'The page and the data are saved automatically. The 3D models are saved once you open them. The button below fetches all the models of the anatomy model you use at once, so everything also works without internet. The other anatomy model (Settings) is not downloaded.')));

    const msg = el('p', '', ''); msg.setAttribute('role', 'status');
    const choose = el('select') as HTMLSelectElement;
    choose.setAttribute('aria-label',T('Kies modellen','Choose models'));
    const allOption = document.createElement('option');allOption.value='all';allOption.textContent=T('Alle modellen','All models');choose.append(allOption);
    const families = ['skeleton','joints','ligaments','muscles','vessels','nerves','organs','skin','insertions','lymphoid','regions','reference'];
    const familyLabels:Record<string,string>={skeleton:T('Skelet','Skeleton'),joints:T('Gewrichten','Joints'),ligaments:T('Banden','Ligaments'),muscles:T('Spieren','Muscles'),vessels:T('Vaten','Vessels'),nerves:T('Zenuwen','Nerves'),organs:T('Organen','Organs'),skin:T('Huid','Skin'),insertions:T('Aanhechtingen','Attachments'),lymphoid:T('Lymfatisch','Lymphatic'),regions:T('Regio’s','Regions'),reference:T('Referentie','Reference')};
    const byFamily=(f:string)=>families.find(k=>new RegExp('(?:^|[/_-])'+k+'(?:[._/-]|$)','i').test(f));
    for(const f of families)if(files.some(x=>byFamily(x)===f)){const opt=document.createElement('option');opt.value=f;opt.textContent=familyLabels[f];choose.append(opt);}
    if(choose.options.length>1){const label=el('label');label.append(document.createTextNode(T('Download per anatomisch systeem','Download by anatomical system')),choose);body.append(label);}
    const chosen=()=>choose.value==='all'?files:files.filter(f=>byFamily(f)===choose.value);
    const barWrap = el('div', 'ex18-bar-progress'); const bar = el('i'); barWrap.appendChild(bar); barWrap.hidden = true;

    const all = el('button', 'ex18-btn primary', T('Gekozen modellen opslaan', 'Save selected models')); all.type = 'button';
    const pause=el('button','ex18-btn',T('Pauzeren','Pause'));pause.type='button';pause.hidden=true;
    let paused=false;
    pause.addEventListener('click',()=>{paused=!paused;pause.textContent=paused?T('Hervatten','Resume'):T('Pauzeren','Pause');});
    let armed = false;
    choose.addEventListener('change',()=>{armed=false;msg.textContent=chosen().length+' '+T('modelbestanden','model files');});
    all.addEventListener('click', () => {
      if (abort) { abort.abort(); return; }
      if (!mf || !chosen().length) { msg.textContent = T('De lijst met modellen is nu niet te laden. Probeer het later.', 'The model list cannot be loaded now. Try again later.'); return; }
      const cellular = (navigator as Navigator & { connection?: { type?: string; saveData?: boolean } }).connection;
      if (!armed) {
        armed = true;
        msg.textContent = T('Dit kan tientallen megabytes zijn' + (cellular?.type === 'cellular' || cellular?.saveData ? ' en je zit op mobiel internet of datasparen' : '') + '. Gebruik bij voorkeur wifi. Klik nog een keer om te starten.', 'This can be tens of megabytes' + (cellular?.type === 'cellular' || cellular?.saveData ? ' and you are on mobile data or data saver' : '') + '. Wifi is best. Click once more to start.');
        return;
      }
      armed = false;
      void navigator.storage?.persist?.().catch(() => false);
      const ctl = new AbortController(); abort = ctl;
      pause.hidden=false;paused=false;pause.textContent=T('Pauzeren','Pause');clear.disabled=true;
      choose.disabled=true;all.textContent = T('Stoppen', 'Stop'); barWrap.hidden = false; bar.style.width = '0';
      void (async () => {
        const cache = await caches.open(MODELS);
        const queue = [...chosen()]; const total = queue.length; let done = 0, failed = 0;
        const worker = async (): Promise<void> => {
          while (queue.length && !ctl.signal.aborted) {
            if(paused||document.hidden){await new Promise(r=>setTimeout(r,500));continue;}
            const f = queue.shift()!; const key = keyOf(mf, f);
            try {
              if (!key) failed++;
              else if (!(await cache.match(key))) { const res = await fetch(urlOf(mf, f).href, { signal: ctl.signal }); if (res.ok && res.status === 200) {
                const bytes=await res.clone().arrayBuffer();
                const header=new DataView(bytes);
                if(bytes.byteLength>=12 && header.getUint32(0,true)===0x46546c67 && header.getUint32(8,true)===bytes.byteLength) await cache.put(key,res);
                else failed++;
              } else failed++; }
            } catch { if (ctl.signal.aborted) return; failed++; }
            done++; bar.style.width = Math.round((done / total) * 100) + '%'; msg.textContent = done + ' / ' + total;
          }
        };
        await Promise.all(Array.from({length:cellular?.saveData||cellular?.type==='cellular'?1:2},()=>worker()));
        abort = null; choose.disabled=false; all.textContent = T('Gekozen modellen opslaan', 'Save selected models');
        savedEl.textContent = (await savedCount(mf, files)) + ' / ' + files.length;
        msg.textContent = ctl.signal.aborted ? T('Gestopt. Wat al binnen is blijft bewaard.', 'Stopped. What is already saved stays.') : failed ? T('Klaar, maar ' + failed + ' bestanden zijn niet gelukt. Probeer het nog een keer.', 'Done, but ' + failed + ' files failed. Try again.') : T('Klaar: gekozen modellen zijn opgeslagen.', 'Done: selected models are saved.');
      })().catch(()=>{msg.textContent=T('Opslag mislukt. Controleer de vrije ruimte.','Storage failed. Check free space.');})
      .finally(()=>{paused=false;pause.hidden=true;clear.disabled=false;abort=null;choose.disabled=false;all.textContent=T('Gekozen modellen opslaan','Save selected models');});
    });

    const clear = el('button', 'ex18-btn danger', T('Opgeslagen modellen wissen', 'Clear saved models')); clear.type = 'button';
    let sure = false;
    clear.addEventListener('click', () => {
      if (!sure) { sure = true; clear.textContent = T('Zeker weten? Klik nog een keer', 'Sure? Click again'); window.setTimeout(() => { sure = false; clear.textContent = T('Opgeslagen modellen wissen', 'Clear saved models'); }, 5000); return; }
      sure = false;
      void (async () => {
        await caches.delete(MODELS);
        savedEl.textContent = '0' + (files.length ? ' / ' + files.length : '');
        clear.textContent = T('Opgeslagen modellen wissen', 'Clear saved models');
        msg.textContent = T('Gewist. Je notities, pins en instellingen blijven bewaard; de modellen worden opnieuw opgehaald als je ze opent.', 'Cleared. Your notes, pins and settings stay; the models are fetched again when you open them.');
      })();
    });
    const row2 = el('div', 'ex18-row'); row2.append(all,pause,clear);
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

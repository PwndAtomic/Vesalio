import { enqueueNotice } from './noticeQueue';
// "Get the app" hint, once, in the browser only:
//  - iPhone and iPad: how to put Anatavio on the home screen (Share, then Add to Home Screen),
//  - Android: a link to the Android app (the APK in the latest release),
//  - Windows: a link to the Windows app (Setup or Portable in the latest release).
// Not shown inside the apps themselves (Windows app, Android app, iPhone app, home-screen app), on http pages, or after it was closed or had its turn once.
// showInstallHelp() shows the card for this device again on request (Settings and About have a button for it, see scripts/rate-patch.mjs).
// Clicks on the download link are counted anonymously (inst_android, inst_windows), only while the statistics are on.
const KEY = 'osteo.a2hs';
const RELEASES = 'https://github.com/PwndAtomic/Vesalio-Old/releases/latest';
const SHOW_MS = 40000;
const nav = navigator as Navigator & { standalone?: boolean };

type Kind = 'ios' | 'android' | 'windows' | 'other';

const ua = (): string => navigator.userAgent || '';
const isIos = (): boolean => /iPhone|iPad|iPod/.test(ua()) || (ua().includes('Macintosh') && navigator.maxTouchPoints > 1);
const standalone = (): boolean => nav.standalone === true || (!!window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
const nl = (): boolean => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');
/** Inside one of our own apps: the Windows app (Electron), the Android app (served from localhost) or the iPhone app (capacitor). */
const inApp = (): boolean => ua().includes('Electron') || location.protocol === 'capacitor:' || (location.hostname === 'localhost' && /Android/i.test(ua()));

function kind(): Kind {
  if (isIos()) return 'ios';
  if (/Android/i.test(ua())) return 'android';
  if (/Windows/i.test(ua())) return 'windows';
  return 'other';
}

const SHARE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';

function message(k: Kind): string {
  if (k === 'ios') {
    return nl()
      ? 'Zet Anatavio op je beginscherm: tik op ' + SHARE + ' en kies <b>Zet op beginscherm</b>. Dan opent de app schermvullend en werkt ze ook offline.'
      : 'Put Anatavio on your home screen: tap ' + SHARE + ' and choose <b>Add to Home Screen</b>. The app then opens full screen and also works offline.';
  }
  if (k === 'android') {
    return nl()
      ? 'Anatavio is er ook als <b>Android-app</b>: schermvullend en sneller. Download het APK-bestand en open het; Android vraagt dan om installatie uit deze bron toe te staan.'
      : 'Anatavio is also an <b>Android app</b>: full screen and faster. Download the APK file and open it; Android then asks you to allow installing from this source.';
  }
  if (k === 'windows') {
    return nl()
      ? 'Anatavio is er ook als <b>Windows-app</b>: een Setup of een Portable-bestand dat zonder installatie werkt. Download het bij de nieuwste versie.'
      : 'Anatavio is also a <b>Windows app</b>: a Setup file or a Portable file that needs no installation. Download it from the latest version.';
  }
  return nl()
    ? 'Anatavio is er ook als app voor <b>Windows, Android en iPhone/iPad</b>. Bekijk de downloads bij de nieuwste versie.'
    : 'Anatavio is also available as an app for <b>Windows, Android and iPhone/iPad</b>. See the downloads in the latest version.';
}

function count(name: string): void { void import('../profile').then((m) => m.track(name)).catch(() => undefined); }

function show(k: Kind): void {
  if (document.querySelector('.inst-card, .tr3-root')) return;
  const card = document.createElement('div');
  card.className = 'inst-card';
  card.setAttribute('role', 'status');
  card.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom, 0px));z-index:300;display:flex;align-items:center;gap:12px;flex-wrap:wrap;max-width:560px;margin:0 auto;padding:12px 14px;border-radius:16px;background:var(--glass, rgba(20,26,38,.92));color:var(--text, #f3f6fc);border:1px solid var(--line, rgba(160,190,255,.2));box-shadow:0 12px 32px rgba(0,0,0,.4);font:500 13.5px/1.35 system-ui,-apple-system,sans-serif;-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px)';
  const text = document.createElement('div');
  text.style.cssText = 'flex:1 1 220px';
  text.innerHTML = message(k);
  const buttons = document.createElement('div');
  buttons.style.cssText = 'display:flex;gap:8px;flex:none';
  let timer = 0;
  const done = (): void => { window.clearTimeout(timer); try { localStorage.setItem(KEY, '1'); } catch { /* storage not available */ } card.remove(); };
  const hosted = !!document.querySelector('base[data-vesalio-app]');
  if (k !== 'ios' || hosted) {
    const link = document.createElement('a');
    link.href = hosted ? new URL((nl() ? 'nl/' : './') + '#downloads', document.baseURI).href : RELEASES; link.target = '_blank'; link.rel = 'noopener noreferrer';
    link.textContent = hosted ? (nl() ? 'Downloads en installatie' : 'Downloads & install') : (nl() ? 'Downloaden' : 'Download');
    link.style.cssText = 'padding:8px 14px;border-radius:12px;background:var(--accent, #59d2e0);color:#0b1220;font:600 13.5px system-ui,sans-serif;text-decoration:none';
    link.addEventListener('click', () => { count('inst_' + k); done(); });
    buttons.appendChild(link);
  }
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = nl() ? 'Sluiten' : 'Close';
  close.style.cssText = 'padding:8px 12px;border-radius:12px;border:1px solid var(--line, rgba(160,190,255,.25));background:transparent;color:inherit;font:inherit';
  close.addEventListener('click', done);
  buttons.appendChild(close);
  card.append(text, buttons);
  document.body.appendChild(card);
  // it does not stay in the way of the rating popup (60 seconds): after a while it goes away by itself and is not shown again
  timer = window.setTimeout(done, SHOW_MS);
}

/** Shows the card for this device again (from Settings and About). */
export function showInstallHelp(): void { show(kind()); }

export function startInstallHint(): void {
  try {
    if (location.protocol !== 'https:' || inApp() || standalone() || localStorage.getItem(KEY)) return;
  } catch { return; }
  const k = kind();
  if (k === 'other') return;
  enqueueNotice({key:'install',priority:15,delay:90000,expire:600000,run:()=>{try{if(localStorage.getItem(KEY)||standalone()||inApp())return;}catch{return;}show(k);}});
}

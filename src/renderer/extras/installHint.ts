// iPhone and iPad, in the browser (not yet on the home screen): once, a small card that says how to put Vesalio on the home screen (Share, then Add to Home Screen).
// Not shown in the home-screen app itself, in the phone app (it is not on https) or after it was closed once.
const KEY = 'osteo.a2hs';
const nav = navigator as Navigator & { standalone?: boolean };

const isIos = (): boolean => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);
const standalone = (): boolean => nav.standalone === true || (!!window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
const nl = (): boolean => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');

const SHARE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';

function show(): void {
  const card = document.createElement('div');
  card.setAttribute('role', 'status');
  card.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom, 0px));z-index:300;display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;background:var(--glass, rgba(20,26,38,.92));color:var(--text, #f3f6fc);border:1px solid var(--line, rgba(160,190,255,.2));box-shadow:0 12px 32px rgba(0,0,0,.4);font:500 13.5px/1.35 system-ui,-apple-system,sans-serif;-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px)';
  const text = document.createElement('div');
  text.style.flex = '1';
  text.innerHTML = nl()
    ? 'Zet Vesalio op je beginscherm: tik op ' + SHARE + ' en kies <b>Zet op beginscherm</b>. Dan opent de app schermvullend en werkt ze ook offline.'
    : 'Put Vesalio on your home screen: tap ' + SHARE + ' and choose <b>Add to Home Screen</b>. The app then opens full screen and also works offline.';
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = nl() ? 'Sluiten' : 'Close';
  close.style.cssText = 'flex:none;padding:8px 12px;border-radius:12px;border:1px solid var(--line, rgba(160,190,255,.25));background:transparent;color:inherit;font:inherit';
  close.addEventListener('click', () => { try { localStorage.setItem(KEY, '1'); } catch { /* storage not available */ } card.remove(); });
  card.append(text, close);
  document.body.appendChild(card);
}

export function startInstallHint(): void {
  try {
    if (location.protocol !== 'https:' || !isIos() || standalone() || localStorage.getItem(KEY)) return;
  } catch { return; }
  window.setTimeout(show, 8000);
}

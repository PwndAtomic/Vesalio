// Phone phase 3: focus mode, the idle fade and the collapsed selection card. Phone layout only; the layout itself is in phoneLayout.css.
// - Idle fade: after 8 seconds without touching the screen the top bar, the tab bar, the view cube and the selection card fade out (class vs-idle on <html>); any touch brings them back. It waits while a panel, a dialog, a menu, a tour or the rating popup is open. A switch in More turns it off (osteo.idleFade = 0).
// - Focus mode: a row in More hides the interface until the small button at the top right is tapped (class vs-focus).
// - Selection card: collapsed to the name, with an arrow that opens the actions (Isolate, Region, Info) of the card (attribute data-vs-open).
import './phoneLayout.css';

const IDLE_MS = 8000, KEY = 'osteo.idleFade';
const root = document.documentElement;
const isPhone = (): boolean => !!document.querySelector('.app.phone');
const nl = (): boolean => (root.lang || 'nl').toLowerCase().startsWith('nl');
const idleOn = (): boolean => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } };
const busy = (): boolean => !!document.querySelector('.sheet, .modal-backdrop, .fb-back, .ex-menu, .tr3-root, .tour-overlay, .rt-pop, .inst-card, .app.presentation');
const ICON = (d: string): string => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';

let timer = 0;
function arm(): void {
  window.clearTimeout(timer);
  root.classList.remove('vs-idle');
  if (!isPhone() || !idleOn() || root.classList.contains('vs-focus')) return;
  timer = window.setTimeout(() => { if (isPhone() && !busy()) root.classList.add('vs-idle'); else arm(); }, IDLE_MS);
}
for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const) window.addEventListener(ev, arm, { capture: true, passive: true });

function tick(): void {
  if (!isPhone()) return;
  const dutch = nl();
  document.querySelectorAll<HTMLElement>('.peek').forEach((p) => {
    if (p.querySelector('.vs-peek-toggle')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'vs-peek-toggle';
    const label = dutch ? 'Acties tonen' : 'Show actions';
    b.setAttribute('aria-label', label); b.title = label;
    b.innerHTML = ICON('<path d="m6 9 6 6 6-6"/>');
    b.addEventListener('click', (e) => { e.stopPropagation(); if (p.hasAttribute('data-vs-open')) p.removeAttribute('data-vs-open'); else p.setAttribute('data-vs-open', '1'); });
    p.appendChild(b);
  });
  document.querySelectorAll<HTMLElement>('.sheet .more-list').forEach((list) => {
    if (list.querySelector('.vs-focus-row') || !list.closest('.sheet')?.getAttribute('aria-label')?.match(/^(Meer|More)$/)) return;
    const focus = document.createElement('button');
    focus.type = 'button'; focus.className = 'vs-focus-row';
    focus.textContent = dutch ? 'Focusmodus' : 'Focus mode';
    focus.addEventListener('click', () => { list.closest('.sheet')?.querySelector<HTMLElement>('.sheet-close')?.click(); window.setTimeout(() => { root.classList.add('vs-focus'); root.classList.remove('vs-idle'); }, 80); });
    const pref = document.createElement('label');
    pref.className = 'vs-pref';
    const t = document.createElement('span');
    t.textContent = dutch ? 'Interface verbergen bij inactiviteit' : 'Hide the interface when idle';
    const cb = document.createElement('input');
    cb.type = 'checkbox'; cb.checked = idleOn();
    cb.addEventListener('change', () => { try { localStorage.setItem(KEY, cb.checked ? '1' : '0'); } catch { /* storage not available */ } arm(); });
    pref.append(t, cb);
    list.append(focus, pref);
  });
  if (!document.querySelector('.vs-focus-exit')) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'vs-focus-exit';
    const label = dutch ? 'Focusmodus verlaten' : 'Leave focus mode';
    b.setAttribute('aria-label', label); b.title = label;
    b.innerHTML = ICON('<path d="M18 6 6 18M6 6l12 12"/>');
    b.addEventListener('click', () => { root.classList.remove('vs-focus'); arm(); });
    document.body.appendChild(b);
  }
}

let raf = 0;
new MutationObserver(() => { if (!raf) raf = window.requestAnimationFrame(() => { raf = 0; tick(); }); }).observe(document.body, { childList: true, subtree: true });
arm();

// Measures how much room the panels take on the left and right at the bottom of the window, so the bottom viewer toolbar, its pop-ups and the undo banner are centred in the free part of the viewer
// and never sit on top of the info panel, the left panel, the layer button or the open layer picker. The widths are written as --vs-tb-l and --vs-tb-r on <html> (see toolbarPlace.css, used by the undo banner and the messages),
// and the toolbar and its pop-ups are ALSO placed directly (inline !important: left, right, width, margins, no transform, no animation), so no style sheet rule or cached old CSS can put them elsewhere.
// When the free area changes (a panel opens or closes) the toolbar glides to its new place; the glide is switched on 0.8 s after the first placement (class vs-tb-ready on <html>), so nothing slides in at the start.
// Only things that reach the bottom band (the lowest 70 px) count. If less than 300 px would be left, nothing is reserved (the toolbar then overlaps rather than disappears). Not on the phone layout. Measured a few times a second.
// It also sets the class vs-no-sel on <html> while the info panel has no structure name (nothing selected); visual.css then hides the info panel.
// Check in the browser console: getComputedStyle(document.documentElement).getPropertyValue('--vs-tb-l') is not empty when this code is running.
// The phone clean-ups (phoneFix.css / phoneFix.ts) are loaded from here.
import './toolbarPlace.css';
import '../visual.css';
import './phoneFix.css';
import './phoneFix';

const SELECTORS = ['.sidebar', '.left-panel', '.tools-wrap', '.info-wrap', '.info-panel', '#web-layers-dock.is-open'];
const BAR = '.web-right .web-card[aria-label="Weergave"], .web-right .web-card[aria-label="Display"]';
const BAND = 70, GAP = 8, MIN_FREE = 300, READY_MS = 800;

export function startToolbarPlace(): void {
  const root = document.documentElement;
  let lastL = '', lastR = '';
  const update = (): void => {
    const iw = window.innerWidth, ih = window.innerHeight;
    const name = document.querySelector('.info-panel .latin-name')?.textContent?.trim();
    root.classList.toggle('vs-no-sel', !name);
    let l = 0, r = 0;
    for (const sel of SELECTORS) {
      document.querySelectorAll(sel).forEach((e) => {
        const rect = e.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0 || rect.bottom < ih - BAND || rect.right <= 0 || rect.left >= iw) return;
        const cs = getComputedStyle(e);
        if (cs.visibility === 'hidden' || cs.display === 'none') return;
        if ((rect.left + rect.right) / 2 < iw / 2) l = Math.max(l, rect.right + GAP);
        else r = Math.max(r, iw - rect.left + GAP);
      });
    }
    if (iw - l - r < MIN_FREE) {
      const dock = document.querySelector('#web-layers-dock.is-open')?.getBoundingClientRect();
      if (dock && dock.width > 0) { l = Math.round(dock.right + GAP); r = 0; }
      else { l = 0; r = 0; }
    }
    const sl = Math.round(l) + 'px', sr = Math.round(r) + 'px';
    if (sl !== lastL) { root.style.setProperty('--vs-tb-l', sl); lastL = sl; }
    if (sr !== lastR) { root.style.setProperty('--vs-tb-r', sr); lastR = sr; }

    if (document.querySelector('.app.phone')) return;
    const put = (el: HTMLElement, bar: boolean): void => {
      const set = (k: string, v: string): void => { el.style.setProperty(k, v, 'important'); };
      set('left', sl); set('right', sr); set('width', 'fit-content'); set('margin', '0 auto'); set('transform', 'none');
      if (bar) { set('animation', 'none'); set('position', 'fixed'); set('top', 'auto'); set('bottom', 'max(16px, env(safe-area-inset-bottom))'); }
    };
    document.querySelectorAll<HTMLElement>(BAR).forEach((el) => put(el, true));
    document.querySelectorAll<HTMLElement>('.web-pop').forEach((el) => put(el, false));
  };
  update();
  window.setTimeout(() => root.classList.add('vs-tb-ready'), READY_MS);
  window.setInterval(update, 400);
  window.addEventListener('resize', update);
}

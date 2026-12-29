// Measures how much room the panels take on the left and right at the bottom of the window and writes it as --vs-tb-l and --vs-tb-r on <html> (see toolbarPlace.css), so the bottom viewer toolbar,
// its pop-ups and the undo banner are centred in the free part of the viewer and never sit on top of the info panel, the left panel, the layer button or the open layer picker.
// Only things that reach the bottom band (the lowest 70 px) count. If less than 300 px would be left, nothing is reserved (the toolbar then overlaps rather than disappears). Measured a few times a second.
import './toolbarPlace.css';

const SELECTORS = ['.sidebar', '.left-panel', '.tools-wrap', '.info-wrap', '.web-layers-fab', '#web-layers-dock.is-open'];
const BAND = 70, GAP = 8, MIN_FREE = 300;

export function startToolbarPlace(): void {
  const root = document.documentElement;
  let lastL = '', lastR = '';
  const update = (): void => {
    const iw = window.innerWidth, ih = window.innerHeight;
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
    if (iw - l - r < MIN_FREE) { l = 0; r = 0; }
    const sl = Math.round(l) + 'px', sr = Math.round(r) + 'px';
    if (sl !== lastL) { root.style.setProperty('--vs-tb-l', sl); lastL = sl; }
    if (sr !== lastR) { root.style.setProperty('--vs-tb-r', sr); lastR = sr; }
  };
  update();
  window.setInterval(update, 400);
  window.addEventListener('resize', update);
}

// Focus mode (distraction-free viewer): press Shift+F to switch it on or off (saved). While it is on, the panels, the rail and the toolbars fade away after 4 seconds without activity (class vs-idle on <html>, see controls.css);
// only the orientation cube stays. They come back when you press a key, move the pointer to an edge of the window (within 90 px of the left, right or bottom edge, or the top 70 px), or move it over anything that is not the 3D view.
// Orbiting and zooming in the 3D view does not bring them back. They never hide while a dialog, a pop-up, a menu, the layer picker or a text field is in use. There is no touch switch yet (no Shift key): on touch screens focus mode is only available if it was switched on before.
import { T, toast } from './ui18';

const KEY = 'osteo.ui.focus';
const DELAY = 4000;
const EDGE = 90;

export function startFocusMode(): void {
  const root = document.documentElement;
  let on = false;
  try { on = localStorage.getItem(KEY) === '1'; } catch { on = false; }
  let timer = 0;

  const busy = (): boolean => !!document.querySelector('.modal, .web-pop, .vs-menu, #web-layers-dock.is-open, input:focus, textarea:focus, select:focus, [contenteditable="true"]:focus');
  const arm = (): void => {
    window.clearTimeout(timer);
    if (!on) return;
    timer = window.setTimeout(() => { if (busy()) arm(); else root.classList.add('vs-idle'); }, DELAY);
  };
  const wake = (): void => { root.classList.remove('vs-idle'); arm(); };
  const set = (v: boolean): void => {
    on = v;
    try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* not possible here */ }
    root.classList.toggle('vs-focus', v);
    wake();
    toast(v ? T('Focusmodus aan (Shift+F)', 'Focus mode on (Shift+F)') : T('Focusmodus uit', 'Focus mode off'));
  };

  window.addEventListener('pointermove', (e) => {
    if (!on) return;
    const over = e.target as HTMLElement | null;
    const edge = e.clientX < EDGE || e.clientX > window.innerWidth - EDGE || e.clientY > window.innerHeight - EDGE || e.clientY < 70;
    if (edge || (over && !over.closest('canvas'))) wake();
  }, { passive: true, capture: true });
  window.addEventListener('keydown', (e) => {
    const tgt = e.target as HTMLElement | null;
    const typing = !!tgt?.closest('input, textarea, select, [contenteditable="true"]');
    if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'f' && !typing) { e.preventDefault(); set(!on); return; }
    if (on && e.key !== 'Shift') wake();
  }, true);

  root.classList.toggle('vs-focus', on);
  arm();
}

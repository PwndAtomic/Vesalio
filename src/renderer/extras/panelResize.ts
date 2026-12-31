// Resizable side panels (computer, wide windows): a thin handle on the edge of the left panel and of the info panel. Drag it, or focus it and use the arrow keys (Home = default width).
// The width is saved (localStorage osteo.ui.panels, one place for the panel state) and restored at the next start. Double-click resets.
// The things that sit next to the panels follow: the top bar, the Tools panel and the label area read the measured edge through CSS variables (see panelResize.css).
// Not used on phones, tablets in portrait, below 900 px, while a course tab or the quiz layout is open (those have their own fixed layout).
// Started once from main.tsx when the browser is idle. It looks at the page a few times a second, so it also works when React draws the panels again.
import { readJson, writeJson, T } from './ui18';
import './panelResize.css';

type Side = 'sidebar' | 'info';
interface PanelState { sidebarW?: number; infoW?: number }
interface Cfg { sel: string; rootClass: string; min: number; max: number; key: keyof PanelState; edge: 'left' | 'right' }

const KEY = 'osteo.ui.panels';
const CFG: Record<Side, Cfg> = {
  sidebar: { sel: '.app:not(.phone) .sidebar', rootClass: 'vs-side-resized', min: 240, max: 360, key: 'sidebarW', edge: 'right' },
  info: { sel: '.app:not(.phone) .info-wrap', rootClass: 'vs-info-resized', min: 260, max: 520, key: 'infoW', edge: 'left' },
};
const SIDES: Side[] = ['sidebar', 'info'];
const handles: Record<Side, HTMLElement | null> = { sidebar: null, info: null };
let dragging: Side | null = null;
let frame = 0;
let started = false;

const root = (): HTMLElement => document.documentElement;
const load = (): PanelState => readJson<PanelState>(KEY, {});
const store = (p: PanelState): void => { writeJson(KEY, { ...load(), ...p }); };
const find = (side: Side): HTMLElement | null => document.querySelector<HTMLElement>(CFG[side].sel);
const clamp = (side: Side, w: number): number => Math.max(CFG[side].min, Math.min(Math.min(CFG[side].max, Math.round(window.innerWidth * 0.45)), Math.round(w)));

function allowed(): boolean {
  return window.innerWidth >= 900 && !document.querySelector('.app.phone') && !document.body.classList.contains('crs-open')
    && !document.querySelector('.sidebar .quiz-panel') && !root().classList.contains('is-portrait');
}

function nudge(): void {
  if (frame) return;
  frame = window.requestAnimationFrame(() => { frame = 0; window.dispatchEvent(new Event('resize')); });
}

function updateVars(): void {
  const s = find('sidebar');
  if (s && root().classList.contains(CFG.sidebar.rootClass)) root().style.setProperty('--vs-side-right', Math.round(s.getBoundingClientRect().right + 10) + 'px');
  const i = find('info');
  if (i && root().classList.contains(CFG.info.rootClass)) root().style.setProperty('--vs-info-w', Math.round(i.getBoundingClientRect().width) + 'px');
}

function apply(side: Side, w: number): void {
  const el = find(side);
  if (!el) return;
  el.style.width = w + 'px';
  if(side==='sidebar') root().style.setProperty('--vs-sidebar-w',w+'px');
  el.classList.add('vs-sized');
  root().classList.add(CFG[side].rootClass);
  updateVars();
}

function release(side: Side): void {
  const el = find(side);
  if (el) { el.style.removeProperty('width'); el.classList.remove('vs-sized'); }
  if(side==='sidebar') root().style.removeProperty('--vs-sidebar-w');
  root().classList.remove(CFG[side].rootClass);
  handles[side]?.remove(); handles[side] = null;
}

function reset(side: Side): void {
  store({ [CFG[side].key]: undefined });
  release(side);
  nudge();
}

function placeHandle(side: Side, el: HTMLElement): void {
  const h = handles[side];
  if (!h) return;
  const r = el.getBoundingClientRect();
  h.style.display = r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' ? 'block' : 'none';
  h.style.left = Math.round((CFG[side].edge === 'right' ? r.right : r.left) - 5) + 'px';
  h.style.top = Math.round(r.top) + 'px';
  h.style.height = Math.round(r.height) + 'px';
  h.setAttribute('aria-valuenow', String(Math.round(r.width)));
}

function ensureHandle(side: Side): void {
  if (handles[side]?.isConnected) return;
  const cfg = CFG[side];
  const h = document.createElement('div');
  h.className = 'vs-resize';
  h.setAttribute('role', 'separator');
  h.setAttribute('aria-orientation', 'vertical');
  h.setAttribute('aria-valuemin', String(cfg.min));
  h.setAttribute('aria-valuemax', String(cfg.max));
  h.setAttribute('aria-label', side === 'sidebar' ? T('Breedte van het linkerpaneel', 'Width of the left panel') : T('Breedte van het rechterpaneel', 'Width of the right panel'));
  h.title = T('Sleep om de breedte aan te passen (dubbelklik: standaard)', 'Drag to resize (double-click: default)');
  h.tabIndex = 0;

  h.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragging = side; h.setPointerCapture(e.pointerId); h.classList.add('drag'); document.body.classList.add('vs-resizing');
  });
  h.addEventListener('pointermove', (e) => {
    if (dragging !== side) return;
    const el = find(side);
    if (!el) return;
    const r = el.getBoundingClientRect();
    apply(side, clamp(side, cfg.edge === 'right' ? e.clientX - r.left : r.right - e.clientX));
    placeHandle(side, el); nudge();
  });
  const end = (e: PointerEvent): void => {
    if (dragging !== side) return;
    dragging = null; h.classList.remove('drag'); document.body.classList.remove('vs-resizing');
    try { h.releasePointerCapture(e.pointerId); } catch { /* already released */ }
    const el = find(side);
    if (el) store({ [cfg.key]: Math.round(el.getBoundingClientRect().width) });
  };
  h.addEventListener('pointerup', end);
  h.addEventListener('pointercancel', end);
  h.addEventListener('lostpointercapture',end);
  h.addEventListener('dblclick', () => reset(side));
  h.addEventListener('keydown', (e) => {
    const el = find(side);
    if (!el) return;
    if (e.key === 'Home') { e.preventDefault(); reset(side); return; }
    const grow = cfg.edge === 'right' ? 'ArrowRight' : 'ArrowLeft';
    const shrink = cfg.edge === 'right' ? 'ArrowLeft' : 'ArrowRight';
    if (e.key !== grow && e.key !== shrink) return;
    e.preventDefault();
    const w = clamp(side, el.getBoundingClientRect().width + (e.key === grow ? 16 : -16));
    apply(side, w); store({ [cfg.key]: w }); placeHandle(side, el); nudge();
  });
  document.body.appendChild(h);
  handles[side] = h;
}

function sync(): void {
  const ok = allowed();
  for (const side of SIDES) {
    const el = find(side);
    if (!el || !ok) { if (handles[side] || root().classList.contains(CFG[side].rootClass)) release(side); continue; }
    const saved = load()[CFG[side].key];
    if (typeof saved === 'number' && Number.isFinite(saved) && dragging === null) {
      const w=clamp(side,saved);
      if (!el.classList.contains('vs-sized') || el.style.width!==w+'px') apply(side,w);
    }
    ensureHandle(side);
    placeHandle(side, el);
  }
  updateVars();
}

export function startPanelResize(): void {
  if (started) return;
  started = true;
  const resize = new ResizeObserver(sync);
  const panels = new Map<Side,HTMLElement>();
  function observe() {
    for (const side of SIDES) {
      const previous=panels.get(side), next=find(side);
      if(previous===next)continue;
      if(previous){resize.unobserve(previous);panels.delete(side);}
      if(next){resize.observe(next);panels.set(side,next);}
    }
    sync();
  }
  window.setInterval(observe, 400);
  observe();
  window.addEventListener('resize', sync);
  sync();
}

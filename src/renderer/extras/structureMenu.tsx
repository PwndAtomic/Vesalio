// The context menu for anatomical structures: right-click (or press and hold on a touch screen) a structure in the lists, or the 3D view while something is selected.
// It uses the shared ContextMenu of ui/kit and acts through what the app already has: a click on the list row selects it, and the keys of the keyboard list (F favourite, M learned, I info,
// L labels, X x-ray, Esc clear, Home start view) are pressed for you. Nothing in the viewer or the lists is changed.
// Not in text fields and dialogs (the normal menu stays there). A right-drag in the 3D view (panning) does not open the menu. Started once from main.tsx when the browser is idle.
import { createRoot, type Root } from 'react-dom/client';
import { ContextMenu, type MenuItem } from '../ui/kit/ContextMenu';
import { T, toast } from './ui18';

let root: Root | null = null;
let seq = 0;
let started = false;
let suppressClick = false;
let rightDown: { x: number; y: number } | null = null;
let pressTimer = 0;

const press = (key: string): void => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); };
const clean = (s: string | null | undefined): string => (s ?? '').replace(/\s+/g, ' ').trim();
const currentName = (): string => clean(document.querySelector('.info-panel .latin-name')?.textContent);

async function copy(text: string): Promise<void> {
  try { await navigator.clipboard.writeText(text); } catch {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch { /* not possible here */ }
    ta.remove();
  }
  toast(T('Naam gekopieerd', 'Name copied'));
}

function close(): void { root?.render(null); }

function open(x: number, y: number, title: string, items: MenuItem[]): void {
  if (!root) { const host = document.createElement('div'); host.id = 'vs-menu-host'; document.body.appendChild(host); root = createRoot(host); }
  root.render(<ContextMenu key={++seq} x={x} y={y} title={title} label={T('Contextmenu', 'Context menu')} items={items} onClose={close} />);
}

function rowMenu(x: number, y: number, row: HTMLElement): void {
  const name = clean(row.textContent);
  const later = (fn: () => void): void => { row.click(); window.setTimeout(fn, 90); };
  open(x, y, name, [
    { id: 'select', label: T('Selecteren', 'Select'), icon: 'pointer', onSelect: () => row.click() },
    { id: 'fav', label: T('Favoriet', 'Favourite'), icon: 'star', hint: 'F', onSelect: () => later(() => press('f')) },
    { id: 'learned', label: T('Geleerd', 'Learned'), icon: 'check', hint: 'M', onSelect: () => later(() => press('m')) },
    { id: 'info', label: T('Informatie', 'Information'), icon: 'info', hint: 'I', onSelect: () => later(() => press('i')) },
    { id: 's1', separator: true },
    { id: 'copy', label: T('Kopieer naam', 'Copy name'), icon: 'copy', onSelect: () => { void copy(name); } },
  ]);
}

function canvasMenu(x: number, y: number): void {
  const name = currentName();
  open(x, y, name, [
    { id: 'fav', label: T('Favoriet', 'Favourite'), icon: 'star', hint: 'F', onSelect: () => press('f') },
    { id: 'learned', label: T('Geleerd', 'Learned'), icon: 'check', hint: 'M', onSelect: () => press('m') },
    { id: 'info', label: T('Informatie', 'Information'), icon: 'info', hint: 'I', onSelect: () => press('i') },
    { id: 's1', separator: true },
    { id: 'labels', label: T('Labels aan of uit', 'Labels on or off'), icon: 'tag', hint: 'L', onSelect: () => press('l') },
    { id: 'xray', label: T('Röntgenweergave', 'X-ray'), icon: 'scan', hint: 'X', onSelect: () => press('x') },
    { id: 's2', separator: true },
    { id: 'copy', label: T('Kopieer naam', 'Copy name'), icon: 'copy', onSelect: () => { void copy(name); } },
    { id: 'clear', label: T('Selectie wissen', 'Clear selection'), icon: 'x', hint: 'Esc', onSelect: () => press('Escape') },
    { id: 'home', label: T('Beginweergave', 'Start view'), icon: 'home', hint: 'Home', onSelect: () => press('Home') },
  ]);
}

export function startStructureMenu(): void {
  if (started) return;
  started = true;

  document.addEventListener('pointerdown', (e) => { rightDown = e.button === 2 ? { x: e.clientX, y: e.clientY } : null; }, true);

  document.addEventListener('contextmenu', (ev) => {
    const t = ev.target as HTMLElement | null;
    if (!t || t.closest('input, textarea, select, [contenteditable="true"], .modal, .ex18-box, .vs-menu')) return;
    const row = t.closest<HTMLElement>('.tree-btn.leaf');
    if (row) { ev.preventDefault(); rowMenu(ev.clientX, ev.clientY, row); return; }
    if (t.closest('canvas') && currentName()) {
      if (rightDown && Math.hypot(ev.clientX - rightDown.x, ev.clientY - rightDown.y) > 5) return; // a right-drag pans the view
      ev.preventDefault(); canvasMenu(ev.clientX, ev.clientY);
    }
  }, true);

  // touch screens: press and hold a list row
  document.addEventListener('touchstart', (e) => {
    const row = (e.target as HTMLElement | null)?.closest<HTMLElement>('.tree-btn.leaf');
    const p = e.touches[0];
    if (!row || !p || e.touches.length !== 1) return;
    window.clearTimeout(pressTimer);
    pressTimer = window.setTimeout(() => { suppressClick = true; window.setTimeout(() => { suppressClick = false; }, 900); rowMenu(p.clientX, p.clientY, row); }, 550);
  }, { passive: true });
  for (const name of ['touchmove', 'touchend', 'touchcancel']) document.addEventListener(name, () => window.clearTimeout(pressTimer), { passive: true });
  document.addEventListener('click', (e) => { if (suppressClick) { suppressClick = false; e.preventDefault(); e.stopPropagation(); } }, true);
}

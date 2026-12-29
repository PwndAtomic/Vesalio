// The layer picker: a separate round button at the bottom left of the screen (browser PC layout). Press it and a small panel opens HORIZONTALLY out of the button, to the right of it, with the bottom edge level
// with the button. It STAYS open while you choose layers (rows, quick views, opacity) and closes only when you tap or click outside it, press Esc, or press the button again. Content: LayersPicker.tsx.
// It is the ONLY layers button: the Layers button of the rail is hidden (layersDock.css), unless the window is so low that this button would sit on the rail; then the script puts the class vs-fab-off on <html>,
// this button hides and the rail button works again. It starts closed every time (nothing is remembered: it is a picker, not a dock).
// PLACE: the script puts the panel on screen by itself (left, top, width and height written straight on the element as inline !important, so no style sheet rule for panels can move it, which had put it at the top of the screen).
// The top is worked out from the real height of the panel: top = window height - 16 - height, so its bottom edge is level with the button. NOTHING OVERLAPS: it stays next to the button and takes the height that is free there
// (a scroll bar when the list is longer); only when less than 200 px is free (a left panel that is open) it moves to the right of what is in the way. Measured a few times a second.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Bootstrap } from '../../shared/types';
import type { Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import type { ViewerState } from '../viewer/state';
import { LayersPicker } from './LayersPicker';
import { KitIcon } from './kit/Icon';
import '../layersDock.css';

const listeners = new Set<() => void>();
let open = false;

export function setLayersDock(v: boolean): void {
  if (open === v) return;
  open = v;
  listeners.forEach((f) => f());
}
export function toggleLayersDock(): void { setLayersDock(!open); }

export function useLayersDock(): boolean {
  const [v, setV] = useState(open);
  useEffect(() => {
    const f = (): void => setV(open);
    listeners.add(f); f();
    return () => { listeners.delete(f); };
  }, []);
  return v;
}

interface Place { left: number; bottom: number; width: number; maxHeight: number }
interface Box { left: number; right: number; top: number; bottom: number }

const FAB = 44, MARGIN = 16, FAB_LEFT = 20, GAP = 8, WIDTH = 232, EDGE = 8, MIN_H = 200, MAX_H = 440;
const BLOCKERS = ['.web-rail', '.sidebar', '.tools-wrap', '.navbar', '.web-right > *', '.info-wrap', '.web-atlas', '.web-pop', '.web-fly', '.web-hint', '.modal', '.crs-dockbtn', '.vs-undo.on', '.loading-bar', '.ex-hint'];

function blockers(): Box[] {
  const out: Box[] = [];
  for (const sel of BLOCKERS) {
    document.querySelectorAll(sel).forEach((e) => {
      const r = e.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden') out.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
    });
  }
  return out;
}

const hits = (a: Box, b: Box): boolean => a.left < b.right + EDGE && a.right > b.left - EDGE && a.top < b.bottom + EDGE && a.bottom > b.top - EDGE;

/** Right next to the button, level with its bottom, as tall as the free height there allows; further right only when that height is too small. */
function findPlace(natural: number): Place {
  const iw = window.innerWidth, ih = window.innerHeight;
  const all = blockers();
  const startX = FAB_LEFT + FAB + GAP;

  // 1. next to the button: the free height is what lies below the lowest thing above that column
  let limit = 10;
  for (const b of all) {
    if (b.left < startX + WIDTH + EDGE && b.right > startX - EDGE && b.top < ih - MARGIN) limit = Math.max(limit, b.bottom + EDGE);
  }
  const free = ih - MARGIN - limit;
  if (startX + WIDTH <= iw - EDGE && free >= MIN_H) return { left: startX, bottom: MARGIN, width: WIDTH, maxHeight: Math.min(natural, MAX_H, free) };

  // 2. something is in the way there: move to the right of it, then shrink if needed
  for (const cap of [MAX_H, 300, MIN_H]) {
    const h = Math.min(natural, cap, ih - MARGIN - 10);
    if (h < 120) continue;
    let w = WIDTH;
    let x = startX;
    for (let i = 0; i < 14; i++) {
      const rect: Box = { left: x, right: x + w, top: ih - MARGIN - h, bottom: ih - MARGIN };
      const b = all.find((o) => hits(rect, o));
      if (!b) return { left: x, bottom: MARGIN, width: w, maxHeight: h };
      x = Math.ceil(b.right + EDGE + 2);
      if (x + w > iw - EDGE) {
        if (iw - EDGE - x >= 200) w = iw - EDGE - x; else break;
      }
    }
  }
  return { left: startX, bottom: MARGIN, width: Math.min(WIDTH, iw - startX - EDGE), maxHeight: Math.max(120, Math.min(300, ih - 40)) }; // nothing free: the least bad spot
}

export function LayersDock({ lang, boot, engine, vs }: { lang: Lang; boot: Bootstrap; engine: ViewerEngine; vs: ViewerState | null }) {
  const isOpen = useLayersDock();
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  const [fabHidden, setFabHidden] = useState(false);
  const box = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const label = lang === 'nl' ? 'Lagen' : 'Layers';

  useEffect(() => {
    document.documentElement.classList.add('vs-layers-docked'); // the left panel then shows a note instead of its own Layers tab
    return () => { document.documentElement.classList.remove('vs-layers-docked', 'vs-fab-off'); };
  }, []);

  // the rail button comes back only when this button has to hide
  useEffect(() => { document.documentElement.classList.toggle('vs-fab-off', fabHidden); }, [fabHidden]);

  // open and close with an animation: mount first, show on the next frames; hide first, unmount when it has faded
  useEffect(() => {
    if (isOpen) {
      setMounted(true);
      const a = window.requestAnimationFrame(() => window.requestAnimationFrame(() => setShown(true)));
      return () => window.cancelAnimationFrame(a);
    }
    setShown(false);
    const t = window.setTimeout(() => setMounted(false), 220);
    return () => window.clearTimeout(t);
  }, [isOpen]);

  // the place of the panel, written straight on the element (inline, !important): left, width, maximum height, then the top from the real height
  useLayoutEffect(() => {
    const place = (): void => {
      const ih = window.innerHeight;
      const rail = document.querySelector('.web-rail')?.getBoundingClientRect();
      setFabHidden(!!rail && rail.width > 0 && rail.bottom + EDGE > ih - MARGIN - FAB);
      const el = box.current;
      if (!mounted || !el) return;
      const p = findPlace((body.current?.scrollHeight ?? 320) + 14);
      const put = (k: string, v: string): void => { el.style.setProperty(k, v, 'important'); };
      put('position', 'fixed'); put('right', 'auto'); put('bottom', 'auto'); put('height', 'auto');
      put('left', p.left + 'px'); put('width', p.width + 'px'); put('max-height', p.maxHeight + 'px');
      put('top', Math.max(10, Math.round(ih - p.bottom - el.offsetHeight)) + 'px');
    };
    place();
    const id = window.setInterval(place, 400);
    window.addEventListener('resize', place);
    return () => { window.clearInterval(id); window.removeEventListener('resize', place); };
  }, [mounted]);

  // it closes when you tap or click outside it, or press Esc; choosing layers does NOT close it
  useEffect(() => {
    if (!isOpen) return;
    const down = (e: PointerEvent): void => {
      const t = e.target as HTMLElement | null;
      if (t?.closest('#web-layers-dock, .web-layers-fab')) return;
      setLayersDock(false);
    };
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); setLayersDock(false); } };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('keydown', key, true);
    return () => { window.removeEventListener('pointerdown', down, true); window.removeEventListener('keydown', key, true); };
  }, [isOpen]);

  const keepOpen = (): void => undefined;

  return (
    <>
      <button type="button" className={'web-layers-fab glass' + (isOpen ? ' on' : '')} style={fabHidden ? { display: 'none' } : undefined} aria-label={label} title={label} data-tip={label}
        aria-expanded={isOpen} aria-controls="web-layers-dock" onClick={toggleLayersDock}>
        <KitIcon name="layers" size={20} />
      </button>
      {mounted && (
        <aside id="web-layers-dock" ref={box} className={'web-layers-dock glass' + (shown ? ' is-open' : '')} aria-label={label}>
          <div ref={body} className="web-layers-body">
            <LayersPicker lang={lang} boot={boot} vs={vs} engine={engine} onChoose={keepOpen} />
          </div>
        </aside>
      )}
    </>
  );
}

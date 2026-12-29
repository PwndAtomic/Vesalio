// The layer picker: a separate round button at the bottom left of the screen (browser PC layout). Press it and a small panel opens HORIZONTALLY out of the button, to the right of it, with the bottom edge level
// with the button (so it never opens at the top of the screen). Choose a layer or a quick view and the panel closes itself. Content: LayersPicker.tsx.
// It is the ONLY layers button: the Layers button of the rail is hidden (layersDock.css), unless the window is so low that this button would sit on the rail; then the script puts the class vs-fab-off on <html>,
// this button hides and the rail button works again. It starts closed every time (nothing is remembered: it is a picker, not a dock).
// NOTHING OVERLAPS: the panel stays right next to the button and takes the height that is free there (it gets a scroll bar when the list is longer): the rail above the button, for example, limits the height.
// Only when there is less than 200 px of free height next to the button (a left panel that is open, for example) does it move to the right of what is in the way. Measured a few times a second.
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
  const column: Box = { left: startX, right: startX + WIDTH, top: 0, bottom: ih };
  let limit = 10;
  for (const b of all) {
    if (b.left < column.right + EDGE && b.right > column.left - EDGE && b.top < ih - MARGIN) limit = Math.max(limit, b.bottom + EDGE);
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
  const [place, setPlace] = useState<Place>({ left: FAB_LEFT + FAB + GAP, bottom: MARGIN, width: WIDTH, maxHeight: 360 });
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

  // where the button and the panel can be without touching anything
  useLayoutEffect(() => {
    const measure = (): void => {
      const ih = window.innerHeight;
      const rail = document.querySelector('.web-rail')?.getBoundingClientRect();
      setFabHidden(!!rail && rail.width > 0 && rail.bottom + EDGE > ih - MARGIN - FAB);
      if (!mounted) return;
      const p = findPlace((body.current?.scrollHeight ?? 320) + 14);
      setPlace((cur) => (cur.left === p.left && cur.bottom === p.bottom && cur.width === p.width && cur.maxHeight === p.maxHeight ? cur : p));
    };
    measure();
    const id = window.setInterval(measure, 400);
    window.addEventListener('resize', measure);
    return () => { window.clearInterval(id); window.removeEventListener('resize', measure); };
  }, [mounted]);

  // outside click and Esc close it
  useEffect(() => {
    if (!isOpen) return;
    const down = (e: PointerEvent): void => {
      const t = e.target as HTMLElement | null;
      if (t?.closest('#web-layers-dock, .web-layers-fab, .web-rail')) return;
      setLayersDock(false);
    };
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); setLayersDock(false); } };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('keydown', key, true);
    return () => { window.removeEventListener('pointerdown', down, true); window.removeEventListener('keydown', key, true); };
  }, [isOpen]);

  const choose = (): void => { window.setTimeout(() => setLayersDock(false), 350); }; // a moment, so the change is seen

  return (
    <>
      <button type="button" className={'web-layers-fab glass' + (isOpen ? ' on' : '')} style={fabHidden ? { display: 'none' } : undefined} aria-label={label} title={label} data-tip={label}
        aria-expanded={isOpen} aria-controls="web-layers-dock" onClick={toggleLayersDock}>
        <KitIcon name="layers" size={20} />
      </button>
      {mounted && (
        <aside id="web-layers-dock" className={'web-layers-dock glass' + (shown ? ' is-open' : '')} aria-label={label}
          style={{ left: place.left, bottom: place.bottom, width: place.width, maxHeight: place.maxHeight }}>
          <div ref={body} className="web-layers-body">
            <LayersPicker lang={lang} boot={boot} vs={vs} engine={engine} onChoose={choose} />
          </div>
        </aside>
      )}
    </>
  );
}

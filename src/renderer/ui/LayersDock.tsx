// The layer picker: a separate round button at the bottom left of the screen (browser PC layout). Press it and the layers open in a small animated panel; choose a layer, a preset or solo and the panel closes itself.
// It is the ONLY layers button: the Layers button of the rail is hidden (layersDock.css), unless the window is so low that this button would sit on the rail; then the script puts the class vs-fab-off on <html>,
// this button hides and the rail button works again. It starts closed every time (nothing is remembered: it is a picker, not a dock).
// NOTHING OVERLAPS: the panel is placed on screen where it touches no other part of the interface. The window is measured a few times a second (rail, left panel, Tools panel, top bar, right-hand controls, info panel,
// Atlas and course panels, pop-ups, dialogs, the undo pill ...) and the panel goes above the button, or, when something is in the way, to the right of it, with a smaller height or width if needed.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Bootstrap } from '../../shared/types';
import type { Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import type { ViewerState } from '../viewer/state';
import { LayersPanel } from './LayersPanel';
import { IconButton } from './kit/Button';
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

const FAB = 44, MARGIN = 16, GAP = 10, WIDTH = 300, EDGE = 8;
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

/** The nearest spot to the button where a panel of this height touches nothing. */
function findPlace(natural: number): Place {
  const iw = window.innerWidth, ih = window.innerHeight;
  const all = blockers();
  all.push({ left: MARGIN + 4, right: MARGIN + 4 + FAB, top: ih - MARGIN - FAB, bottom: ih - MARGIN });
  for (const bottom of [MARGIN + FAB + GAP, MARGIN]) {
    for (const cap of [560, 380, 240]) {
      const h = Math.min(natural, cap, ih - bottom - 10);
      if (h < 160) continue;
      let w = WIDTH;
      let x = MARGIN + 4;
      for (let i = 0; i < 14; i++) {
        const rect: Box = { left: x, right: x + w, top: ih - bottom - h, bottom: ih - bottom };
        const b = all.find((o) => hits(rect, o));
        if (!b) return { left: x, bottom, width: w, maxHeight: h };
        x = Math.ceil(b.right + EDGE + 2);
        if (x + w > iw - EDGE) {
          if (iw - EDGE - x >= 240) w = iw - EDGE - x; else break;
        }
      }
    }
  }
  return { left: MARGIN + 4, bottom: MARGIN + FAB + GAP, width: Math.min(WIDTH, iw - 2 * MARGIN), maxHeight: Math.max(160, Math.min(380, ih - 90)) }; // nothing free: the least bad spot
}

export function LayersDock({ lang, boot, engine, vs }: { lang: Lang; boot: Bootstrap; engine: ViewerEngine; vs: ViewerState | null }) {
  const isOpen = useLayersDock();
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  const [fabHidden, setFabHidden] = useState(false);
  const [place, setPlace] = useState<Place>({ left: MARGIN + 4, bottom: MARGIN + FAB + GAP, width: WIDTH, maxHeight: 420 });
  const box = useRef<HTMLElement>(null);
  const head = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const nl = lang === 'nl';
  const label = nl ? 'Lagen' : 'Layers';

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
      const natural = (head.current?.offsetHeight ?? 52) + (body.current?.scrollHeight ?? 400) + 2;
      const p = findPlace(natural);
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
        <aside id="web-layers-dock" ref={box} className={'web-layers-dock glass' + (shown ? ' is-open' : '')} aria-label={label}
          style={{ left: place.left, bottom: place.bottom, width: place.width, maxHeight: place.maxHeight }}>
          <header ref={head} className="web-layers-head">
            <h3>{label}</h3>
            <IconButton icon="x" label={nl ? 'Sluiten' : 'Close'} onClick={() => setLayersDock(false)} />
          </header>
          <div ref={body} className="left-panel web-layers-body">
            <LayersPanel lang={lang} boot={boot} vs={vs} engine={engine} onChoose={choose} />
          </div>
        </aside>
      )}
    </>
  );
}

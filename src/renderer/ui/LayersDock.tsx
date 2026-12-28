// The Layers dock: the layers get their own panel on the right of the screen (browser PC layout), next to the controls of the right dock, instead of being a tab of the left panel.
// The Layers button of the rail opens and closes it; the choice is remembered (localStorage osteo.ui.layersDock). It sits to the left of the right-hand controls (and of the info panel when that is open),
// measured on screen a few times a second, so it never covers them. It starts closed.
import { useEffect, useLayoutEffect, useState } from 'react';
import type { Bootstrap } from '../../shared/types';
import type { Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import type { ViewerState } from '../viewer/state';
import { LayersPanel } from './LayersPanel';
import { IconButton } from './kit/Button';
import '../layersDock.css';

const KEY = 'osteo.ui.layersDock';
const listeners = new Set<() => void>();
const read = (): boolean => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
let open = read();

export function toggleLayersDock(): void {
  open = !open;
  try { localStorage.setItem(KEY, open ? '1' : '0'); } catch { /* storage not available: kept for this session only */ }
  listeners.forEach((f) => f());
}

export function useLayersDock(): boolean {
  const [v, setV] = useState(open);
  useEffect(() => {
    const f = (): void => setV(open);
    listeners.add(f); f();
    return () => { listeners.delete(f); };
  }, []);
  return v;
}

export function LayersDock({ lang, boot, engine, vs }: { lang: Lang; boot: Bootstrap; engine: ViewerEngine; vs: ViewerState | null }) {
  const isOpen = useLayersDock();
  const [right, setRight] = useState(24);
  const nl = lang === 'nl';

  useEffect(() => {
    document.documentElement.classList.add('vs-layers-docked'); // the left panel then shows a note instead of its own Layers tab
    return () => { document.documentElement.classList.remove('vs-layers-docked'); };
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;
    const measure = (): void => {
      const lefts = Array.from(document.querySelectorAll('.web-right .web-card, .info-wrap')).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0).map((r) => r.left);
      const l = lefts.length ? Math.min(...lefts) : window.innerWidth - 24;
      setRight(Math.max(8, Math.round(window.innerWidth - l + 12)));
    };
    measure();
    const id = window.setInterval(measure, 500);
    window.addEventListener('resize', measure);
    return () => { window.clearInterval(id); window.removeEventListener('resize', measure); };
  }, [isOpen]);

  if (!isOpen) return null;
  return (
    <aside className="web-layers-dock glass" style={{ right }} aria-label={nl ? 'Lagen' : 'Layers'}>
      <header className="web-layers-head">
        <h3>{nl ? 'Lagen' : 'Layers'}</h3>
        <IconButton icon="x" label={nl ? 'Sluiten' : 'Close'} onClick={toggleLayersDock} />
      </header>
      <div className="left-panel web-layers-body">
        <LayersPanel lang={lang} boot={boot} vs={vs} engine={engine} />
      </div>
    </aside>
  );
}

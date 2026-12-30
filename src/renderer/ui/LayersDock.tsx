// A persistent workspace dock. The canvas reserves its own space beside it, rather than sitting behind it.
import { useEffect, useState } from 'react';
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

export function LayersDock({ lang, boot, engine, vs }: { lang: Lang; boot: Bootstrap; engine: ViewerEngine; vs: ViewerState | null }) {
  const isOpen = useLayersDock();
  const label = lang === 'nl' ? 'Lagen' : 'Layers';
  useEffect(() => {
    document.documentElement.classList.add('vs-layers-docked');
    return () => { document.documentElement.classList.remove('vs-layers-docked'); setLayersDock(false); };
  }, []);
  useEffect(() => {
    if (!isOpen) return;
    const key = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || document.querySelector('[aria-modal="true"], .modal')) return;
      e.stopPropagation();
      setLayersDock(false);
      document.querySelector<HTMLButtonElement>('.web-layers-fab')?.focus();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [isOpen]);
  if (!isOpen) return null;
  return (
    <aside id="web-layers-dock" className="web-layers-dock glass is-open" aria-label={label}>
      <header className="vs-layer-dock-header">
        <KitIcon name="layers" size={19} />
        <h2>{label}</h2>
        <button type="button" className="vs-layer-close" aria-label={lang === 'nl' ? 'Lagen sluiten' : 'Close layers'} onClick={() => { setLayersDock(false); document.querySelector<HTMLButtonElement>('.web-layers-fab')?.focus(); }}><KitIcon name="x" size={18} /></button>
      </header>
      <div className="web-layers-body">
        <LayersPicker lang={lang} boot={boot} vs={vs} engine={engine} onChoose={() => undefined} />
      </div>
    </aside>
  );
}

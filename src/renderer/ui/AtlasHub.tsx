// The Atlas tab: Anatomy Standard first (pages with labelled pictures); the atlas made from the 3D model is a separate choice next to it.
import { lazy, Suspense, useMemo, useState } from 'react';
import type { Bootstrap } from '../../shared/types';
import type { Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import { Atlas } from './Atlas';
import { AnatomyStandard } from './AnatomyStandard';
import { norm, setDutch } from './asData';
import '../atlas2.css';
const AnatomyLab = lazy(() => import('./AnatomyLab').then(m => ({ default: m.AnatomyLab })));

export function AtlasHub(p: { lang: Lang; boot: Bootstrap; engine: ViewerEngine; onClose: () => void; onShow3D: (id: string) => void }) {
  const nl = p.lang === 'nl';
  useMemo(() => {
    const m: Record<string, string> = {};
    for (const l of p.boot.layers) for (const s of l.structures) if (s.dutch && s.dutch !== s.latin) m[norm(s.latin)] ??= s.dutch;
    for (const l of p.boot.landmarks) if (l.dutch && l.dutch !== l.latin) m[norm(l.latin)] ??= l.dutch;
    setDutch(m);
    return m;
  }, [p.boot]);
  const [source, setSource] = useState<'as' | 'model' | 'lab'>(() => { try { const stored = localStorage.getItem('osteo.atlasSource'); return stored === 'model' || stored === 'lab' ? stored : 'as'; } catch { return 'as'; } });
  const pick = (s: 'as' | 'model' | 'lab'): void => { setSource(s); try { localStorage.setItem('osteo.atlasSource', s); } catch { /* no storage */ } };
  const switcher = (
    <div className="atlas-seg" role="tablist">
      <button role="tab" aria-selected={source === 'as'} className={source === 'as' ? 'on' : ''} onClick={() => pick('as')}>Anatomy Standard</button>
      <button role="tab" aria-selected={source === 'model'} className={source === 'model' ? 'on' : ''} onClick={() => pick('model')}>{nl ? '3D-model' : '3D model'}</button>
      <button role="tab" aria-selected={source === 'lab'} className={source === 'lab' ? 'on' : ''} onClick={() => pick('lab')}>{nl ? 'Lab' : 'Labs'}</button>
    </div>
  );
  if (source === 'lab') return <Suspense fallback={<div className="atlas" role="status">{nl ? 'Lab laden…' : 'Loading labs…'}</div>}><AnatomyLab {...p} switcher={switcher} /></Suspense>;
  return source === 'as'
    ? <AnatomyStandard lang={p.lang} onClose={p.onClose} switcher={switcher} />
    : <Atlas lang={p.lang} boot={p.boot} engine={p.engine} onClose={p.onClose} onShow3D={p.onShow3D} switcher={switcher} />;
}

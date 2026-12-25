// Lab: guided tour. The camera visits the whole body, every division and every region; the caption shows the path.
import { useEffect, useMemo, useState } from 'react';
import type { Bootstrap } from '../../shared/types';
import { t, type Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import { AnatomyIndex } from '../viewer/regionIndex';
import { buildTour } from './tour';

interface Props { lang: Lang; boot: Bootstrap; engine: ViewerEngine; reduce: boolean; onClose: () => void }

export function TourOverlay({ lang, boot, engine, reduce, onClose }: Props) {
  const index = useMemo(() => new AnatomyIndex(boot), [boot]);
  const steps = useMemo(() => buildTour(index), [index]);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(!reduce); // with reduce motion the tour is stepped by hand

  useEffect(() => { engine.focusTarget(steps[i].target); }, [engine, steps, i]);
  useEffect(() => {
    if (!playing) return;
    const id = window.setTimeout(() => { if (i + 1 < steps.length) setI(i + 1); else setPlaying(false); }, steps[i].ms);
    return () => window.clearTimeout(id);
  }, [playing, i, steps]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const caption = index.crumbs(steps[i].target).map((c) => c.label).join(' › ');
  return (
    <div className="tour-overlay glass" role="region" aria-label={t(lang, 'labTour')}>
      <span className="tag">{t(lang, 'labBadge')}</span>
      <div className="tour-caption" aria-live="polite"><strong>{t(lang, 'tourStepWord')} {i + 1}/{steps.length}</strong> · {caption}</div>
      <div className="btn-row">
        <button className="chip" disabled={i === 0} onClick={() => { setPlaying(false); setI(i - 1); }}>{t(lang, 'tourPrev')}</button>
        <button className="chip" onClick={() => setPlaying(!playing)}>{playing ? t(lang, 'tourPause') : t(lang, 'tourPlay')}</button>
        <button className="chip" disabled={i + 1 >= steps.length} onClick={() => { setPlaying(false); setI(i + 1); }}>{t(lang, 'tourNext')}</button>
        <button className="chip danger" onClick={onClose}>{t(lang, 'tourStop')}</button>
      </div>
    </div>
  );
}

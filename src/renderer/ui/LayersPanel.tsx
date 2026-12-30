// The Layers panel as ONE component: today's pick, the presets, the layer list with an eye button, a colour dot and, when a layer is opened, its opacity and the muscle depth. Used by the left panel (LeftPanel.tsx, its Layers tab),
// by the layer picker of the bottom-left button (LayersDock.tsx) and by the phone sheet, so all show exactly the same thing.
// A layer is switched on or off with engine.setLayerVisible (the eye), its opacity with engine.setLayerOpacity (a slider that only shows when the layer is opened with the arrow). The dot has the colour of the tissue.
// onChoose (optional) is called after a real choice: a preset, a layer on or off, or solo. The picker uses it to close itself. The opacity and depth sliders do not call it (you keep moving them).
// On the phone "Structure of the day" is not shown here: it is in Studeren (extras/phoneBody.ts); this component only passes the pick on in window.__vsDay.
import { useEffect, useState } from 'react';
import type { Bootstrap, LayerInfo, Structure } from '../../shared/types';
import { t, type Key, type Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import type { LayerState, PresetId, ViewerState } from '../viewer/state';
import { EmptyState, Skeleton } from './States';
import './layersPanel.css';
import { AnatomySubLayers } from './AnatomySubLayers';
import { MusclePeel } from './DissectionControls';

const sideTag = (side: string): string => (side === 'dexter' ? ' (dext.)' : side === 'sinister' ? ' (sin.)' : '');

/** The colour of each layer: the tissue colours of the 3D model (viewer/tissue.ts, scripts/ios-patch16.mjs). */
const LAYER_COLORS: Record<string, string> = {
  skeleton: '#c8ba9d', joints: '#9dbac6', ligaments: '#aba08a', muscles: '#b05b5c', vessels: '#c53644', nerves: '#c98508', organs: '#c97a70', skin: '#bd8d77',
};

function Eye({ on }: { on: boolean }) {
  return on
    ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z" /><circle cx="12" cy="12" r="3" /></svg>
    : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 3l18 18" /><path d="M10.6 6.1A10.6 10.6 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.5 7.5C3.8 9.3 2 12 2 12s4 6 10 6a9.7 9.7 0 0 0 4-.9" /></svg>;
}

function FasciaToggle({ lang, engine, on }: { lang: string; engine: { setTools(p: { fascia: boolean }): void }; on: boolean }) {
  return (
    <label className="depth fascia-toggle">
      <input type="checkbox" checked={on} onChange={(e) => engine.setTools({ fascia: e.target.checked })} />
      {lang === 'nl' ? ' Fascia, slijmbeurzen en peesscheden' : ' Fascia, bursae and tendon sheaths'}
    </label>
  );
}

function LayerRow({ lang, boot, info, st, engine, vs, onChoose }: { lang: Lang; boot: Bootstrap; info: LayerInfo; st: LayerState; engine: ViewerEngine; vs: ViewerState; onChoose?: () => void }) {
  const [open, setOpen] = useState(false);
  const nl = lang === 'nl';
  const unavailable = st.load === 'unavailable';
  const status = unavailable ? (info.status === 'not-available' ? t(lang, 'notAvailable') : t(lang, 'modelsMissing'))
    : st.load === 'loading' ? t(lang, 'loading')
    : st.load === 'loaded' ? `${st.structures} ${t(lang, 'structures')}`
    : st.load === 'error' ? (st.error ?? 'Error') : t(lang, 'ready');
  const eyeLabel = `${st.visible ? (nl ? 'Verberg laag' : 'Hide layer') : (nl ? 'Toon laag' : 'Show layer')}: ${info.latin}`;
  return (
    <li className={'layer-row' + (unavailable ? ' disabled' : '') + (st.load === 'loading' ? ' busy' : '')} title={unavailable ? (info.unavailableReason ?? '') : ''}>
      <div className="layer-head">
        <button className={'layer-eye' + (st.visible ? ' on' : '')} disabled={unavailable} aria-pressed={st.visible} aria-label={eyeLabel} title={eyeLabel}
          onClick={() => { engine.setLayerVisible(info.id, !st.visible); onChoose?.(); }}><Eye on={st.visible} /></button>
        <i className="layer-dot" style={{ background: LAYER_COLORS[info.id] ?? 'var(--muted, #8a8f98)' }} aria-hidden="true" />
        <span className="layer-title">{info.latin}<small>{nl ? info.dutch : info.english}</small></span>
        <button className="mini" disabled={unavailable} onClick={() => { engine.soloLayer(info.id); onChoose?.(); }} aria-label={`${t(lang, 'solo')}: ${info.latin}`} title={t(lang, 'solo')}>◎</button>
        <button className="layer-more" disabled={unavailable} aria-expanded={open} aria-label={`${nl ? 'Opties' : 'Options'}: ${info.latin}`} title={nl ? 'Doorzichtigheid en meer' : 'Opacity and more'} onClick={() => setOpen(!open)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
      </div>
      <div className="layer-meta">{status}</div>
      {open && !unavailable && (
        <div className="layer-body">
          <label>
            {t(lang, 'opacity')}
            <input type="range" min={0} max={1} step={0.01} value={st.opacity} disabled={!st.visible} aria-label={`${t(lang, 'opacity')}: ${info.latin}`}
              onChange={(e) => engine.setLayerOpacity(info.id, Number(e.target.value))} />
          </label>
          <AnatomySubLayers info={info} lang={lang} engine={engine} vs={vs} />
          {info.id === 'muscles' && <MusclePeel lang={lang} boot={boot} vs={vs} engine={engine} />}
          {info.id === 'muscles' && info.structures.some(s => s.depthLevel !== undefined) && (
            <label className="depth">
              {t(lang, 'muscleDepth')}
              <input type="range" min={1} max={vs.maxMuscleDepth} step={1} value={Math.min(vs.tools.muscleDepth, vs.maxMuscleDepth)} disabled={!st.hasDepthLevels}
                onChange={(e) => engine.setTools({ muscleDepth: Number(e.target.value) })} />
              {!st.hasDepthLevels && <small>{t(lang, 'muscleDepthNone')}</small>}
            </label>
          )}
        </div>
      )}
      {unavailable && info.unavailableReason && <div className="layer-reason">{info.unavailableReason}</div>}
      {st.unmapped > 0 && <div className="layer-reason warn">{st.unmapped} {t(lang, 'unmappedWarn')}</div>}
    </li>
  );
}

interface Props { lang: Lang; boot: Bootstrap; vs: ViewerState | null; engine: ViewerEngine | null; dayPick?: Structure | null; onPick?: (id: string) => void; onChoose?: () => void }

export function LayersPanel({ lang, boot, vs, engine, dayPick, onPick, onChoose }: Props) {
  const presets: [PresetId, Key][] = [['skeleton', 'presetSkeleton'], ['muscles', 'presetMuscles'], ['neurovascular', 'presetNeuro'], ['full', 'presetFull']];
  const anyUnavailable = boot.layers.some((l) => l.status === 'not-available');
  // the pick of the day for the phone: Studeren shows it (extras/phoneBody.ts)
  useEffect(() => {
    (window as unknown as { __vsDay?: unknown }).__vsDay = dayPick ? { id: dayPick.id, layer: dayPick.layer, latin: dayPick.latin + sideTag(dayPick.side), category: dayPick.category } : null;
  }, [dayPick]);
  if (!vs || !engine) return <Skeleton lines={7} label={t(lang, 'loading')} />;
  const phone = typeof document !== 'undefined' && !!document.querySelector('.app.phone');
  return (
    <>
      {dayPick && onPick && !phone && (
        <section className="day-card" aria-label={t(lang, 'dayTitle')}>
          <div className="kicker">{t(lang, 'dayTitle')}</div>
          <div className="day-name" lang="la">{dayPick.latin}{sideTag(dayPick.side)}</div>
          <div className="sub">{dayPick.category}</div>
          <button className="chip" onClick={() => onPick(dayPick.id)}>{t(lang, 'dayShow')}</button>
        </section>
      )}
      <h2>{t(lang, 'presets')}</h2>
      <div className="preset-row">{presets.map(([id, key]) => <button key={id} className="chip" onClick={() => { engine.applyPreset(id); onChoose?.(); }}>{t(lang, key)}</button>)}</div>
      <h2>{t(lang, 'layers')}</h2>
      <ul className="layer-list">
        {boot.layers.map((info) => { const st = vs.layers.find((l) => l.id === info.id); return st ? <LayerRow key={info.id} boot={boot} lang={lang} info={info} st={st} engine={engine} vs={vs} onChoose={onChoose} /> : null; })}
      </ul>
      {anyUnavailable && <EmptyState compact icon="layers" title={t(lang, 'layerUnavailableTitle')} text={t(lang, 'layerUnavailableText')} />}
    </>
  );
}

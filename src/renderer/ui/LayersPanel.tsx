// The Layers panel as ONE component: today's pick, the presets, the layer list with switches, opacity and the muscle depth. Used by the left panel (LeftPanel.tsx, its Layers tab)
// and by the layer picker of the bottom-left button (LayersDock.tsx), so both show exactly the same thing.
// onChoose (optional) is called after a real choice: a preset, a layer on or off, or solo. The picker uses it to close itself. The opacity and depth sliders do not call it (you keep moving them).
import type { Bootstrap, LayerInfo, Structure } from '../../shared/types';
import { t, type Key, type Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import type { LayerState, PresetId, ViewerState } from '../viewer/state';
import { EmptyState, Skeleton } from './States';

const sideTag = (side: string): string => (side === 'dexter' ? ' (dext.)' : side === 'sinister' ? ' (sin.)' : '');

function LayerRow({ lang, info, st, engine, vs, onChoose }: { lang: Lang; info: LayerInfo; st: LayerState; engine: ViewerEngine; vs: ViewerState; onChoose?: () => void }) {
  const unavailable = st.load === 'unavailable';
  const status = unavailable ? (info.status === 'not-available' ? t(lang, 'notAvailable') : t(lang, 'modelsMissing'))
    : st.load === 'loading' ? t(lang, 'loading')
    : st.load === 'loaded' ? `${st.structures} ${t(lang, 'structures')}`
    : st.load === 'error' ? (st.error ?? 'Error') : t(lang, 'ready');
  return (
    <li className={'layer-row' + (unavailable ? ' disabled' : '') + (st.load === 'loading' ? ' busy' : '')} title={unavailable ? (info.unavailableReason ?? '') : ''}>
      <label className="layer-head">
        <input type="checkbox" checked={st.visible} disabled={unavailable} onChange={(e) => { engine.setLayerVisible(info.id, e.target.checked); onChoose?.(); }} />
        <span className="layer-title">{info.latin}<small>{lang === 'nl' ? info.dutch : info.english}</small></span>
        <button className="mini" disabled={unavailable} onClick={(e) => { e.preventDefault(); engine.soloLayer(info.id); onChoose?.(); }} aria-label={`${t(lang, 'solo')}: ${info.latin}`} title={t(lang, 'solo')}>◎</button>
      </label>
      <input type="range" min={0} max={1} step={0.01} value={st.opacity} disabled={unavailable || !st.visible} aria-label={`${t(lang, 'opacity')}: ${info.latin}`}
        onChange={(e) => engine.setLayerOpacity(info.id, Number(e.target.value))} />
      <div className="layer-meta">{status}</div>
      {unavailable && info.unavailableReason && <div className="layer-reason">{info.unavailableReason}</div>}
      {st.unmapped > 0 && <div className="layer-reason warn">{st.unmapped} {t(lang, 'unmappedWarn')}</div>}
      {info.id === 'muscles' && !unavailable && (
        <label className="depth">
          {t(lang, 'muscleDepth')}
          <input type="range" min={1} max={vs.maxMuscleDepth} step={1} value={Math.min(vs.tools.muscleDepth, vs.maxMuscleDepth)} disabled={!st.hasDepthLevels}
            onChange={(e) => engine.setTools({ muscleDepth: Number(e.target.value) })} />
          {!st.hasDepthLevels && <small>{t(lang, 'muscleDepthNone')}</small>}
        </label>
      )}
    </li>
  );
}

interface Props { lang: Lang; boot: Bootstrap; vs: ViewerState | null; engine: ViewerEngine | null; dayPick?: Structure | null; onPick?: (id: string) => void; onChoose?: () => void }

export function LayersPanel({ lang, boot, vs, engine, dayPick, onPick, onChoose }: Props) {
  const presets: [PresetId, Key][] = [['skeleton', 'presetSkeleton'], ['muscles', 'presetMuscles'], ['neurovascular', 'presetNeuro'], ['full', 'presetFull']];
  const anyUnavailable = boot.layers.some((l) => l.status === 'not-available');
  if (!vs || !engine) return <Skeleton lines={7} label={t(lang, 'loading')} />;
  return (
    <>
      {dayPick && onPick && (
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
        {boot.layers.map((info) => { const st = vs.layers.find((l) => l.id === info.id); return st ? <LayerRow key={info.id} lang={lang} info={info} st={st} engine={engine} vs={vs} onChoose={onChoose} /> : null; })}
      </ul>
      {anyUnavailable && <EmptyState compact icon="layers" title={t(lang, 'layerUnavailableTitle')} text={t(lang, 'layerUnavailableText')} />}
    </>
  );
}

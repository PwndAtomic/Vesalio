// Left panel with three tabs: layers (presets, toggles, opacity), regions (thumbnails) and my list (favorites, recent, learned).
import { useMemo, useState } from 'react';
import type { Bootstrap, LayerInfo, Structure } from '../../shared/types';
import type { Progress } from '../../shared/progressModel';
import type { LeftTab } from '../../shared/sessionModel';
import { t, type Key, type Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import { AnatomyIndex, difficultyAllowed } from '../viewer/regionIndex';
import type { LayerState, PresetId, ViewerState } from '../viewer/state';
import type { ThumbService } from '../viewer/thumbs';
import { EmptyState, Skeleton } from './States';
import { Thumb } from './Thumb';
import { structureOfTheDay } from '../lab/dayPick';

interface Props {
  lang: Lang; boot: Bootstrap; vs: ViewerState | null; engine: ViewerEngine | null; progress: Progress;
  thumbs: ThumbService | null; tab: LeftTab; onTab: (t: LeftTab) => void; onPick: (id: string) => void;
}

const sideTag = (side: string): string => (side === 'dexter' ? ' (dext.)' : side === 'sinister' ? ' (sin.)' : '');

function LayerRow({ lang, info, st, engine, vs }: { lang: Lang; info: LayerInfo; st: LayerState; engine: ViewerEngine; vs: ViewerState }) {
  const unavailable = st.load === 'unavailable';
  const status = unavailable ? (info.status === 'not-available' ? t(lang, 'notAvailable') : t(lang, 'modelsMissing'))
    : st.load === 'loading' ? t(lang, 'loading')
    : st.load === 'loaded' ? `${st.structures} ${t(lang, 'structures')}`
    : st.load === 'error' ? (st.error ?? 'Error') : t(lang, 'ready');
  return (
    <li data-layer={info.id} className={'layer-row' + (unavailable ? ' disabled' : '') + (st.load === 'loading' ? ' busy' : '')} title={unavailable ? (info.unavailableReason ?? '') : ''}>
      <label className="layer-head">
        <input type="checkbox" checked={st.visible} disabled={unavailable} onChange={(e) => engine.setLayerVisible(info.id, e.target.checked)} />
        <span className="layer-title">{info.latin}<small>{lang === 'nl' ? info.dutch : info.english}</small></span>
        <button className="mini" disabled={unavailable} onClick={(e) => { e.preventDefault(); engine.soloLayer(info.id); }} aria-label={`${t(lang, 'solo')}: ${info.latin}`} title={t(lang, 'solo')}>◎</button>
      </label>
      <input type="range" min={0} max={1} step={0.01} value={st.opacity} disabled={unavailable || !st.visible} aria-label={`${t(lang, 'opacity')}: ${info.latin}`}
        onChange={(e) => engine.setLayerOpacity(info.id, Number(e.target.value))} />
      <div className="layer-meta">{status}</div>
      {unavailable && info.unavailableReason && <div className="layer-reason">{info.unavailableReason}</div>}
      {st.unmapped > 0 && <div className="layer-reason warn">{st.unmapped} {t(lang, 'unmappedWarn')}</div>}
      {info.id === 'muscles' && !unavailable && <FasciaToggle lang={lang} engine={engine} on={vs.tools.fascia} />}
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

function FasciaToggle({ lang, engine, on }: { lang: string; engine: { setTools(p: { fascia: boolean }): void }; on: boolean }) {
  return (
    <label className="depth fascia-toggle">
      <input type="checkbox" checked={on} onChange={(e) => engine.setTools({ fascia: e.target.checked })} />
      {lang === 'nl' ? ' Fascia, slijmbeurzen en peesscheden' : ' Fascia, bursae and tendon sheaths'}
    </label>
  );
}

function StructureButton({ s, lang, active, onPick, thumbs, size = 28 }: { s: Structure; lang: Lang; active: boolean; onPick: (id: string) => void; thumbs: ThumbService | null; size?: number }) {
  return (
    <button className={'tree-btn leaf' + (active ? ' active' : '')} onClick={() => onPick(s.id)} aria-current={active ? 'true' : undefined}>
      <Thumb service={thumbs} target={{ kind: 'structure', id: s.id }} layer={s.layer} size={size} alt={`${t(lang, 'thumbAlt')} ${s.latin}`} />
      <span>{s.latin}{sideTag(s.side)}</span>
    </button>
  );
}

export function LeftPanel({ lang, boot, vs, engine, progress, thumbs, tab, onTab, onPick }: Props) {
  const index = useMemo(() => new AnatomyIndex(boot), [boot]);
  const [openRegion, setOpenRegion] = useState<string | null>(null);
  const [listLimit, setListLimit] = useState(60);
  const tabs: [LeftTab, Key][] = [['layers', 'tabLayers'], ['regions', 'tabRegions'], ['mylist', 'tabMy']];
  const presets: [PresetId, Key][] = [['skeleton', 'presetSkeleton'], ['muscles', 'presetMuscles'], ['neurovascular', 'presetNeuro'], ['full', 'presetFull']];
  const diff = vs?.tools.difficulty ?? 'expert';
  const allStructures = useMemo(() => boot.layers.flatMap((l) => l.structures), [boot]);
  const byId = useMemo(() => new Map(allStructures.map((s) => [s.id, s])), [allStructures]);
  const pick = (ids: string[]): Structure[] => ids.map((id) => byId.get(id)).filter((s): s is Structure => !!s);
  const dayPick = useMemo(() => structureOfTheDay(allStructures.filter((s) => s.layer === 'skeleton' || engine?.hasEntry(s.id)), new Date()), [allStructures, engine]);
  const anyUnavailable = boot.layers.some((l) => l.status === 'not-available');

  return (
    <div className="left-panel">
      <div className="tabs" role="tablist" aria-label="Sidebar">
        {tabs.map(([id, key]) => (
          <button key={id} role="tab" id={'tab-' + id} aria-selected={tab === id} aria-controls={'tabpanel-' + id} className={tab === id ? 'selected' : ''} onClick={() => onTab(id)}>{t(lang, key)}</button>
        ))}
      </div>

      <div className="tab-panel" role="tabpanel" id={'tabpanel-' + tab} aria-labelledby={'tab-' + tab} key={tab}>
        {tab === 'layers' && (
          !vs || !engine ? <Skeleton lines={7} label={t(lang, 'loading')} /> : (
            <>
              {dayPick && (
                <section className="day-card" aria-label={t(lang, 'dayTitle')}>
                  <div className="kicker">{t(lang, 'dayTitle')}</div>
                  <div className="day-name" lang="la">{dayPick.latin}{sideTag(dayPick.side)}</div>
                  <div className="sub">{dayPick.category}</div>
                  <button className="chip" onClick={() => onPick(dayPick.id)}>{t(lang, 'dayShow')}</button>
                </section>
              )}
              <h2>{t(lang, 'presets')}</h2>
              <div className="preset-row">{presets.map(([id, key]) => <button key={id} className="chip" onClick={() => engine.applyPreset(id)}>{t(lang, key)}</button>)}</div>
              <h2>{t(lang, 'layers')}</h2>
              <ul className="layer-list">
                {boot.layers.map((info) => { const st = vs.layers.find((l) => l.id === info.id); return st ? <LayerRow key={info.id} lang={lang} info={info} st={st} engine={engine} vs={vs} /> : null; })}
              </ul>
              {anyUnavailable && <EmptyState compact icon="layers" title={t(lang, 'layerUnavailableTitle')} text={t(lang, 'layerUnavailableText')} />}
            </>
          )
        )}

        {tab === 'regions' && (
          !vs || !engine ? <Skeleton lines={8} label={t(lang, 'loading')} /> : (
            <>
              <button className={'tree-btn root' + (vs.focus.kind === 'body' ? ' active' : '')} onClick={() => engine.backToBody()}>
                <Thumb service={thumbs} target={{ kind: 'body' }} size={40} alt={`${t(lang, 'thumbAlt')} Skeleton humanum`} /><span>Skeleton humanum</span>
              </button>
              {[...index.divisions.values()].map((d) => (
                <div key={d.id} className="division">
                  <button className={'tree-btn division-btn' + (vs.focus.kind === 'division' && vs.focus.id === d.id ? ' active' : '')} onClick={() => engine.focusTarget({ kind: 'division', id: d.id })}>
                    <Thumb service={thumbs} target={{ kind: 'division', id: d.id }} size={40} alt={`${t(lang, 'thumbAlt')} ${d.latin}`} /><span>{d.latin}</span>
                  </button>
                  {d.regionIds.map((rid) => {
                    const r = index.regions.get(rid);
                    if (!r) return null;
                    const open = openRegion === rid;
                    const items = open ? index.structuresOfRegion(rid).filter((s) => difficultyAllowed(s.difficulty, diff)) : [];
                    return (
                      <div key={rid} className="region">
                        <div className="region-row">
                          <button className="twisty" aria-expanded={open} aria-label={r.latin} onClick={() => setOpenRegion(open ? null : rid)}>{open ? '▾' : '▸'}</button>
                          <button className={'tree-btn' + (vs.focus.kind === 'region' && vs.focus.id === rid ? ' active' : '')} onClick={() => { setOpenRegion(rid); engine.focusTarget({ kind: 'region', id: rid }); }}>
                            <Thumb service={thumbs} target={{ kind: 'region', id: rid }} size={36} alt={`${t(lang, 'thumbAlt')} ${r.latin}`} /><span>{r.latin}</span>
                          </button>
                        </div>
                        {open && <ul className="structure-list">{items.slice(0, listLimit).map((s) => <li key={s.id}><StructureButton s={s} lang={lang} active={vs.selectionId === s.id} onPick={onPick} thumbs={thumbs} /></li>)}{items.length > listLimit && <li><button className="tree-btn" onClick={() => setListLimit((n) => n + 120)}>{lang === 'nl' ? 'Toon meer' : 'Show more'} ({items.length - listLimit})</button></li>}</ul>}
                      </div>
                    );
                  })}
                </div>
              ))}
            </>
          )
        )}

        {tab === 'mylist' && (
          <>
            <div className="progress-summary" aria-live="polite">
              <strong>{Object.keys(progress.learned).length}</strong> / {allStructures.length} {t(lang, 'learnedList').toLowerCase()}
              <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={allStructures.length} aria-valuenow={Object.keys(progress.learned).length}>
                <i style={{ width: `${allStructures.length ? (100 * Object.keys(progress.learned).length) / allStructures.length : 0}%` }} />
              </div>
            </div>
            {([['favoritesWord', pick(progress.favorites), 'emptyFavorites'], ['recentWord', pick(progress.recent), 'emptyRecent'], ['learnedList', pick(Object.keys(progress.learned)), 'emptyLearned']] as [Key, Structure[], Key][]).map(([title, list, empty]) => (
              <section key={title}>
                <h2>{t(lang, title)} <span className="count">{list.length}</span></h2>
                {list.length === 0 ? <EmptyState compact icon={title === 'favoritesWord' ? 'star' : 'check'} title={t(lang, empty)} />
                  : <ul className="structure-list flat">{list.slice(0, 60).map((s) => <li key={s.id}><StructureButton s={s} lang={lang} active={vs?.selectionId === s.id} onPick={onPick} thumbs={thumbs} /></li>)}</ul>}
              </section>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

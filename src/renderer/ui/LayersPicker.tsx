// Layer overview and a full-width detail view: visibility and settings are independent.
import { useState } from 'react';
import { AnatomySubLayers } from './AnatomySubLayers';
import { MusclePeel } from './DissectionControls';
import type { Bootstrap, LayerInfo } from '../../shared/types';
import { t, type Key, type Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import type { LayerState, PresetId, ViewerState } from '../viewer/state';
import { KitIcon } from './kit/Icon';

const PRESETS: [PresetId, Key][] = [['skeleton', 'presetSkeleton'], ['muscles', 'presetMuscles'], ['neurovascular', 'presetNeuro'], ['full', 'presetFull']];
const MAIN = ['skeleton', 'muscles', 'ligaments', 'vessels', 'nerves', 'organs'];
const SHORT: Record<string, [string, string]> = {
  skeleton: ['Skelet', 'Skeleton'], muscles: ['Spieren', 'Muscles'], ligaments: ['Banden', 'Ligaments'], vessels: ['Vaten', 'Vessels'], nerves: ['Zenuwen', 'Nerves'], organs: ['Organen', 'Organs'], skin: ['Huid', 'Skin'],
};
interface Row { info: LayerInfo; st: LayerState }
const layerName = (info: LayerInfo, lang: Lang): string => SHORT[info.id]?.[lang === 'nl' ? 0 : 1] ?? (lang === 'nl' ? info.dutch : info.english);
const normalize = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function LayersPicker({ lang, boot, vs, engine, onChoose }: { lang: Lang; boot: Bootstrap; vs: ViewerState | null; engine: ViewerEngine; onChoose: () => void }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [released,setReleased]=useState<number|null>(null);
  const [activeOnly, setActiveOnly] = useState(false);
  const nl = lang === 'nl';
  if (!vs) return <p className="vs-layer-empty" role="status">{t(lang, 'loading')}</p>;
  const rows: Row[] = [];
  for (const info of boot.layers) { const st = vs.layers.find((l) => l.id === info.id); if (st) rows.push({ info, st }); }
  const selected = rows.find(r => r.info.id === openId);
  const active = rows.filter(r => r.st.visible).length;
  const toggle = ({info, st}: Row) => { engine.setLayerVisible(info.id, !st.visible); onChoose(); };
  const eye = (row: Row) => {
    const name = layerName(row.info, lang);
    const label = (row.st.visible ? (nl ? 'Verberg: ' : 'Hide: ') : (nl ? 'Toon: ' : 'Show: ')) + name;
    return <button type="button" className="vs-pick-eye" aria-pressed={row.st.visible} aria-label={label} title={label} disabled={row.st.load === 'unavailable'} onClick={() => toggle(row)}><KitIcon name={row.st.visible ? 'eye' : 'eyeOff'} size={18}/></button>;
  };
  if (selected) {
    const {info, st} = selected;
    const name = layerName(info, lang);
    return <div className="vs-layer-detail">
      <button type="button" className="vs-layer-back" onClick={() => setOpenId(null)}><KitIcon name="chevron" size={16}/>{nl ? 'Alle lagen' : 'All layers'}</button>
      <div className="vs-layer-detail-title"><h3>{name}</h3>{eye(selected)}</div>
      <div className="vs-layer-detail-actions">
        <button type="button" className="vs-layer-action" onClick={() => {engine.soloLayer(info.id); onChoose();}}>{nl ? 'Isoleer laag' : 'Isolate layer'}</button>
        <span className="vs-layer-count">{info.structures.filter(s => !s.members?.length).length} {t(lang, 'structures')}</span>
      </div>
      <label className="vs-layer-opacity"><span>{t(lang, 'opacity')} <output>{Math.round(st.opacity * 100)}%</output></span>
        <input type="range" min={0} max={1} step={0.01} value={st.opacity} disabled={!st.visible} aria-label={t(lang, 'opacity') + ': ' + name} onChange={(e) => engine.setLayerOpacity(info.id, Number(e.target.value))}/>
      </label>
      <AnatomySubLayers key={info.id} info={info} lang={lang} engine={engine} vs={vs}/>
      {info.id === 'muscles' && <MusclePeel lang={lang} boot={boot} vs={vs} engine={engine}/>}
      {info.id === 'muscles' && info.structures.some(s => s.depthLevel !== undefined) && <label className="vs-layer-opacity"><span>{t(lang, 'muscleDepth')}</span><input type="range" min={1} max={Math.max(1,vs.maxMuscleDepth)} step={1} value={Math.min(vs.tools.muscleDepth, vs.maxMuscleDepth)} onChange={(e) => engine.setTools({ muscleDepth: Number(e.target.value) })}/></label>}
    </div>;
  }
  const filtered = rows.filter(r => (!activeOnly || r.st.visible) && normalize([layerName(r.info,lang),r.info.latin,r.info.english,r.info.dutch].join(' ')).includes(normalize(query.trim())));
  const main = filtered.filter(r => MAIN.includes(r.info.id)).sort((a,b) => MAIN.indexOf(a.info.id)-MAIN.indexOf(b.info.id));
  const extra = filtered.filter(r => !MAIN.includes(r.info.id));
  const render = (r: Row) => {
    const unavailable = r.st.load === 'unavailable';
    const name = layerName(r.info,lang);
    return <li className="vs-pick-row" key={r.info.id}>
      <div className="vs-pick-main">{eye(r)}
        <button type="button" className="vs-pick-name" data-layer={r.info.id} disabled={unavailable} title={unavailable ? (r.info.unavailableReason ?? name) : name} onClick={() => setOpenId(r.info.id)}>
          <i className="vs-pick-dot" aria-hidden="true"/><span>{name}</span>
          {r.st.load === 'loading' && <small className="vs-layer-count">…</small>}
          <KitIcon name="chevron" size={15}/>
        </button>
      </div>
    </li>;
  };
  return <div className="vs-layer-overview">
    <div className="vs-layer-summary"><span>{active} / {rows.length} {nl ? 'zichtbaar' : 'visible'}</span><button type="button" className="vs-layer-action" aria-pressed={activeOnly} onClick={() => setActiveOnly(v => !v)}>{nl ? 'Actieve lagen' : 'Active only'}</button></div>
    <input className="vs-layer-search" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={nl ? 'Zoek lagen…' : 'Find layers…'} aria-label={nl ? 'Zoek lagen' : 'Find layers'}/>
    {!query.trim() && !activeOnly && <><h3 className="vs-layer-section-title">{t(lang, 'presets')}</h3><div className="vs-pick-presets">{PRESETS.map(([id,key]) => <button key={id} type="button" onClick={() => { engine.applyPreset(id); onChoose(); }}>{t(lang,key)}</button>)}</div></>}
    {main.length > 0 && <><h3 className="vs-layer-section-title">{nl ? 'Anatomische systemen' : 'Anatomical systems'}</h3><ul className="vs-pick-list">{main.map(render)}</ul></>}
    {extra.length > 0 && <><h3 className="vs-layer-section-title">{nl ? 'Overige lagen' : 'Additional layers'}</h3><ul className="vs-pick-list">{extra.map(render)}</ul></>}
    <button className="vs-layer-action" type="button" onClick={()=>setReleased(engine.releaseHiddenLayers())}>{nl?'Geheugen van verborgen lagen vrijmaken':'Free hidden layer memory'}</button>
    {released!==null && <p className="vs-layer-empty" role="status">{released} {nl?'lagen vrijgegeven. Je offlinebestanden blijven bewaard.':'layers released. Offline files are preserved.'}</p>}
    {!filtered.length && <p className="vs-layer-empty">{nl ? 'Geen lagen gevonden.' : 'No layers found.'}</p>}
  </div>;
}

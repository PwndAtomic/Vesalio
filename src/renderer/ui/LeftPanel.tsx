// Left panel with three tabs: layers (presets, toggles, opacity), regions (thumbnails) and my list (favorites, recent, learned).
// The Layers tab is the shared LayersPanel (also used by the Layers dock on the right in the browser PC layout, see LayersDock.tsx).
import { useMemo, useState } from 'react';
import type { Bootstrap, Structure } from '../../shared/types';
import type { Progress } from '../../shared/progressModel';
import type { LeftTab } from '../../shared/sessionModel';
import { t, type Key, type Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import { AnatomyIndex, difficultyAllowed } from '../viewer/regionIndex';
import type { ViewerState } from '../viewer/state';
import type { ThumbService } from '../viewer/thumbs';
import { EmptyState, Skeleton } from './States';
import { Thumb } from './Thumb';
import { LayersPanel } from './LayersPanel';
import { structureOfTheDay } from '../lab/dayPick';

interface Props {
  lang: Lang; boot: Bootstrap; vs: ViewerState | null; engine: ViewerEngine | null; progress: Progress;
  thumbs: ThumbService | null; tab: LeftTab; onTab: (t: LeftTab) => void; onPick: (id: string) => void;
}

const sideTag = (side: string): string => (side === 'dexter' ? ' (dext.)' : side === 'sinister' ? ' (sin.)' : '');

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
  const diff = vs?.tools.difficulty ?? 'expert';
  const allStructures = useMemo(() => boot.layers.flatMap((l) => l.structures), [boot]);
  const byId = useMemo(() => new Map(allStructures.map((s) => [s.id, s])), [allStructures]);
  const pick = (ids: string[]): Structure[] => ids.map((id) => byId.get(id)).filter((s): s is Structure => !!s);
  const dayPick = useMemo(() => structureOfTheDay(allStructures.filter((s) => s.layer === 'skeleton' || engine?.hasEntry(s.id)), new Date()), [allStructures, engine]);

  return (
    <div className="left-panel">
      <div className="tabs" role="tablist" aria-label="Sidebar">
        {tabs.map(([id, key]) => (
          <button key={id} role="tab" id={'tab-' + id} aria-selected={tab === id} aria-controls={'tabpanel-' + id} className={tab === id ? 'selected' : ''} onClick={() => onTab(id)}>{t(lang, key)}</button>
        ))}
      </div>

      <div className="tab-panel" role="tabpanel" id={'tabpanel-' + tab} aria-labelledby={'tab-' + tab} key={tab}>
        {tab === 'layers' && <LayersPanel lang={lang} boot={boot} vs={vs} engine={engine} dayPick={dayPick} onPick={onPick} />}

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

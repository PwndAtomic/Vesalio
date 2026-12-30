// The content of the layer picker (the round button at the bottom left, see LayersDock.tsx), made like the layer list of professional 3D software: simple rows, progressive disclosure.
// A row is: a neutral eye (press it to show or hide the layer; crossed out when hidden), a small dot in the tissue colour, and the name. Pressing the NAME selects the row: it opens the opacity slider
// (and for the muscles the depth slider) under it; pressing it on a hidden layer shows the layer first. Nothing else is visible until a row is open.
// Main layers, always visible: Skeleton, Muscles, Ligaments, Vessels, Nerves, Organs. Behind "More" (closed): the quick views (skeleton, muscles, nerves and vessels, everything) and the other layers.
// Anatomical sublayers share the loaded meshes; individual groups can be hidden.
// onChoose is called after a real choice (a row or a quick view); the picker leaves it to the caller (it stays open).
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
interface RowProps { boot: Bootstrap; lang: Lang; row: Row; engine: ViewerEngine; vs: ViewerState; open: boolean; onOpen: (v: boolean) => void; onChoose: () => void }

function PickRow({ boot, lang, row, engine, vs, open, onOpen, onChoose }: RowProps) {
  const { info, st } = row;
  const unavailable = st.load === 'unavailable';
  const short = SHORT[info.id];
  const name = short ? short[lang === 'nl' ? 0 : 1] : (lang === 'nl' ? info.dutch : info.english);
  const opacityLabel = `${t(lang, 'opacity')}: ${name}`;
  const eyeLabel = `${st.visible ? (lang === 'nl' ? 'Verbergen' : 'Hide') : (lang === 'nl' ? 'Tonen' : 'Show')}: ${name}`;
  const expanded = open && st.visible;
  return (
    <li className="vs-pick-row">
      <div className="vs-pick-main">
        <button type="button" className="vs-pick-eye" aria-pressed={st.visible} aria-label={eyeLabel} title={unavailable ? (info.unavailableReason ?? '') : eyeLabel} disabled={unavailable}
          onClick={() => { engine.setLayerVisible(info.id, !st.visible); if (st.visible) onOpen(false); onChoose(); }}>
          <KitIcon name={st.visible ? 'eye' : 'eyeOff'} size={16} />
        </button>
        <button type="button" className="vs-pick-name" data-layer={info.id} aria-expanded={expanded} disabled={unavailable} title={opacityLabel}
          onClick={() => { if (!st.visible) { engine.setLayerVisible(info.id, true); onOpen(true); } else onOpen(!open); onChoose(); }}>
          <i className="vs-pick-dot" aria-hidden="true" />
          <span>{name}</span>
        </button>
      </div>
      {expanded && (
        <div className="vs-pick-extra">
          <input type="range" min={0} max={1} step={0.01} value={st.opacity} aria-label={opacityLabel} onChange={(e) => engine.setLayerOpacity(info.id, Number(e.target.value))} />
          <AnatomySubLayers info={info} lang={lang} engine={engine} vs={vs} />
          {info.id === 'muscles' && <MusclePeel lang={lang} boot={boot} vs={vs} engine={engine} />}
          {info.id === 'muscles' && info.structures.some(s => s.depthLevel !== undefined) && (
            <label>
              {t(lang, 'muscleDepth')}
              <input type="range" min={1} max={vs.maxMuscleDepth} step={1} value={Math.min(vs.tools.muscleDepth, vs.maxMuscleDepth)} onChange={(e) => engine.setTools({ muscleDepth: Number(e.target.value) })} />
            </label>
          )}
        </div>
      )}
    </li>
  );
}

export function LayersPicker({ lang, boot, vs, engine, onChoose }: { lang: Lang; boot: Bootstrap; vs: ViewerState | null; engine: ViewerEngine; onChoose: () => void }) {
  const [openId, setOpenId] = useState<string | null>(null);
  if (!vs) return null;
  const rows: Row[] = [];
  for (const info of boot.layers) { const st = vs.layers.find((l) => l.id === info.id); if (st) rows.push({ info, st }); }
  const main = rows.filter((r) => MAIN.includes(r.info.id)).sort((a, b) => MAIN.indexOf(a.info.id) - MAIN.indexOf(b.info.id));
  const more = rows.filter((r) => !MAIN.includes(r.info.id));
  const draw = (r: Row) => <PickRow key={r.info.id} boot={boot} lang={lang} row={r} engine={engine} vs={vs} open={openId === r.info.id} onOpen={(v) => setOpenId(v ? r.info.id : null)} onChoose={onChoose} />;
  return (
    <>
      <ul className="vs-pick-list">{main.map(draw)}</ul>
      <details className="vs-pick-group">
        <summary>{lang === 'nl' ? 'Meer' : 'More'}</summary>
        <div className="vs-pick-presets" role="group" aria-label={t(lang, 'presets')}>
          {PRESETS.map(([id, key]) => <button key={id} type="button" onClick={() => { engine.applyPreset(id); onChoose(); }}>{t(lang, key)}</button>)}
        </div>
        <ul className="vs-pick-list">{more.map(draw)}</ul>
      </details>
    </>
  );
}

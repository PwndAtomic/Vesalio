// The content of the layer picker (the round button at the bottom left, see LayersDock.tsx), made like the layer list of professional 3D software: simple rows with a visibility icon.
// Main layers, always visible: Skeleton, Muscles, Ligaments, Vessels, Nerves, Organs. The icon (an eye, crossed out when hidden) takes the tissue colour of the layer; press the row to show or hide it.
// A small arrow at the end of a visible layer opens its opacity slider (and, for the muscles, the depth slider).
// Behind "More" (closed): the quick views (skeleton, muscles, nerves and vessels, everything) and the other layers (joints, muscle attachments, regions, reference lines).
// Arteries and veins are one layer (Vessels) in the data of the viewer; showing them separately needs the viewer engine to hide them by kind, which is not built.
// onChoose is called after a real choice (a row or a quick view); the picker now leaves it to the caller (it stays open).
import { useState } from 'react';
import type { Bootstrap, LayerInfo } from '../../shared/types';
import { t, type Key, type Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import type { LayerState, PresetId, ViewerState } from '../viewer/state';
import { KitIcon } from './kit/Icon';

const PRESETS: [PresetId, Key][] = [['skeleton', 'presetSkeleton'], ['muscles', 'presetMuscles'], ['neurovascular', 'presetNeuro'], ['full', 'presetFull']];
const MAIN = ['skeleton', 'muscles', 'ligaments', 'vessels', 'nerves', 'organs'];
const SHORT: Record<string, [string, string]> = {
  skeleton: ['Skelet', 'Skeleton'], muscles: ['Spieren', 'Muscles'], ligaments: ['Banden', 'Ligaments'], vessels: ['Vaten', 'Vessels'], nerves: ['Zenuwen', 'Nerves'], organs: ['Organen', 'Organs'],
};

interface Row { info: LayerInfo; st: LayerState }
interface RowProps { lang: Lang; row: Row; engine: ViewerEngine; vs: ViewerState; open: boolean; onOpen: () => void; onChoose: () => void }

function PickRow({ lang, row, engine, vs, open, onOpen, onChoose }: RowProps) {
  const { info, st } = row;
  const unavailable = st.load === 'unavailable';
  const short = SHORT[info.id];
  const name = short ? short[lang === 'nl' ? 0 : 1] : (lang === 'nl' ? info.dutch : info.english);
  const opacityLabel = `${t(lang, 'opacity')}: ${name}`;
  return (
    <li className="vs-pick-row">
      <div className="vs-pick-main">
        <button type="button" className="vs-pick-toggle" data-layer={info.id} aria-pressed={st.visible} disabled={unavailable} title={unavailable ? (info.unavailableReason ?? '') : ''}
          onClick={() => { engine.setLayerVisible(info.id, !st.visible); onChoose(); }}>
          <KitIcon name={st.visible ? 'eye' : 'eyeOff'} size={16} />
          <span>{name}</span>
        </button>
        <button type="button" className="vs-pick-more" aria-expanded={open} aria-label={opacityLabel} title={opacityLabel} disabled={unavailable || !st.visible} onClick={onOpen}>
          <KitIcon name="chevron" size={14} />
        </button>
      </div>
      {open && st.visible && (
        <div className="vs-pick-extra">
          <input type="range" min={0} max={1} step={0.01} value={st.opacity} aria-label={opacityLabel} onChange={(e) => engine.setLayerOpacity(info.id, Number(e.target.value))} />
          {info.id === 'muscles' && st.hasDepthLevels && (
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
  const draw = (r: Row) => <PickRow key={r.info.id} lang={lang} row={r} engine={engine} vs={vs} open={openId === r.info.id} onOpen={() => setOpenId(openId === r.info.id ? null : r.info.id)} onChoose={onChoose} />;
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

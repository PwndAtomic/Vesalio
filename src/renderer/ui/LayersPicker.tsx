// The content of the layer picker (the round button at the bottom left, see LayersDock.tsx): as simple as the layers can be.
// One row per layer: a colour dot (the tissue colour of the layer) and its name. Press the row to show or hide the layer. A small arrow at the end of a visible layer opens its opacity slider (and, for the muscles, the depth slider).
// Above the list, four quick views (skeleton, muscles, nerves and vessels, everything). A real choice (a row or a quick view) calls onChoose, which closes the picker; the sliders do not.
// The full Layers panel (LayersPanel.tsx) stays for the left panel in the other layouts.
import { useState } from 'react';
import type { Bootstrap, LayerInfo } from '../../shared/types';
import { t, type Key, type Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import type { LayerState, PresetId, ViewerState } from '../viewer/state';
import { KitIcon } from './kit/Icon';

const PRESETS: [PresetId, Key][] = [['skeleton', 'presetSkeleton'], ['muscles', 'presetMuscles'], ['neurovascular', 'presetNeuro'], ['full', 'presetFull']];

interface RowProps { lang: Lang; info: LayerInfo; st: LayerState; engine: ViewerEngine; vs: ViewerState; open: boolean; onOpen: () => void; onChoose: () => void }

function PickRow({ lang, info, st, engine, vs, open, onOpen, onChoose }: RowProps) {
  const unavailable = st.load === 'unavailable';
  const name = lang === 'nl' ? info.dutch : info.english;
  const opacityLabel = `${t(lang, 'opacity')}: ${name}`;
  return (
    <li className="vs-pick-row">
      <div className="vs-pick-main">
        <button type="button" className="vs-pick-toggle" aria-pressed={st.visible} disabled={unavailable} title={unavailable ? (info.unavailableReason ?? '') : ''}
          onClick={() => { engine.setLayerVisible(info.id, !st.visible); onChoose(); }}>
          <i className="vs-pick-dot" data-layer={info.id} />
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
  return (
    <>
      <div className="vs-pick-presets" role="group" aria-label={t(lang, 'presets')}>
        {PRESETS.map(([id, key]) => <button key={id} type="button" onClick={() => { engine.applyPreset(id); onChoose(); }}>{t(lang, key)}</button>)}
      </div>
      <ul className="vs-pick-list">
        {boot.layers.map((info) => {
          const st = vs.layers.find((l) => l.id === info.id);
          return st ? <PickRow key={info.id} lang={lang} info={info} st={st} engine={engine} vs={vs} open={openId === info.id} onOpen={() => setOpenId(openId === info.id ? null : info.id)} onChoose={onChoose} /> : null;
        })}
      </ul>
    </>
  );
}

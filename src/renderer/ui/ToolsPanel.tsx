// Right panel: viewer tools (x-ray, transparency, explode, cross-section, labels, difficulty, screenshot, landmarks).
import { useState } from 'react';
import type { Bootstrap, Difficulty } from '../../shared/types';
import { BODY_PARTS } from '../../shared/bodyParts';
import { t, type Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import { MusclePeel, SectionOptions, ExplodeOptions, DetailOptions } from './DissectionControls';
import type { ClipAxis, Quality, ViewerState } from '../viewer/state';

interface Props { lang: Lang; boot: Bootstrap; vs: ViewerState; engine: ViewerEngine }

export function ToolsPanel({ lang, boot, vs, engine }: Props) {
  const [saved, setSaved] = useState<string | null>(null);
  const tools = vs.tools;
  const set = engine.setTools.bind(engine);

  const categoriesByLayer = boot.layers
    .filter((l) => vs.layers.find((s) => s.id === l.id)?.load === 'loaded' || l.id === 'skeleton')
    .map((l) => ({ id: l.id, cats: [...new Set(l.structures.map((s) => s.category))] }))
    .filter((x) => x.cats.length > 0);

  const toggleCategory = (key: string, on: boolean) => {
    const off = new Set(tools.labelCategoriesOff);
    if (on) off.delete(key); else off.add(key);
    set({ labelCategoriesOff: [...off] });
  };

  const shot = async (transparent: boolean) => {
    const url = engine.captureImage(transparent, 2);
    const path = await window.osteo.saveScreenshot(url);
    setSaved(path);
  };

  return (
    <div className="tools-panel">
      <h2>{t(lang, 'tools')}</h2>

      <fieldset className="part-fieldset">
        <legend>{t(lang, 'bodyPartWord')}</legend>
        <div className="part-chips">
          <button className={'chip' + (tools.bodyPart === null ? ' on' : '')} aria-pressed={tools.bodyPart === null} onClick={() => set({ bodyPart: null })}>{t(lang, 'bodyPartAll')}</button>
          {BODY_PARTS.map((p) => (
            <button key={p.id} className={'chip' + (tools.bodyPart === p.id ? ' on' : '')} aria-pressed={tools.bodyPart === p.id} title={p.latin} onClick={() => set({ bodyPart: p.id })}>{lang === 'nl' ? p.dutch : p.english}</button>
          ))}
        </div>
      </fieldset>
      <label className="row"><span>{t(lang, 'autoZoom')}</span><input type="checkbox" checked={tools.autoZoom} onChange={(e) => set({ autoZoom: e.target.checked })} /></label>
      <label className="row"><span>{t(lang, 'shadowsWord')}</span><input type="checkbox" checked={tools.shadows} onChange={(e) => set({ shadows: e.target.checked })} /></label>

      <label className="row"><input type="checkbox" checked={tools.xray} onChange={(e) => set({ xray: e.target.checked })} /> {t(lang, 'xray')}</label>
      <label className="row col">{t(lang, 'transparency')}
        <input type="range" min={0} max={0.95} step={0.01} value={tools.transparency} onChange={(e) => set({ transparency: Number(e.target.value) })} />
      </label>
      <label className="row col">{t(lang, 'explode')}
        <input type="range" min={0} max={1} step={0.01} value={tools.explode} onChange={(e) => set({ explode: Number(e.target.value) })} />
      </label>

      <ExplodeOptions lang={lang} tools={tools} engine={engine} />
      <fieldset>
        <legend><label><input type="checkbox" checked={tools.clipEnabled} onChange={(e) => set({ clipEnabled: e.target.checked })} /> {t(lang, 'clip')}</label></legend>
        <label className="row">{t(lang, 'clipAxis')}
          <select value={tools.clipAxis} disabled={!tools.clipEnabled} onChange={(e) => set({ clipAxis: e.target.value as ClipAxis })}>
            <option value="x">X</option><option value="y">Y</option><option value="z">Z</option>
          </select>
        </label>
        <label className="row col">{t(lang, 'clipPos')}
          <input type="range" min={-1} max={1} step={0.005} value={tools.clipPosition} disabled={!tools.clipEnabled} onChange={(e) => set({ clipPosition: Number(e.target.value) })} />
        </label>
        <label className="row"><input type="checkbox" checked={tools.clipFlip} disabled={!tools.clipEnabled} onChange={(e) => set({ clipFlip: e.target.checked })} /> {t(lang, 'clipFlip')}</label>
      </fieldset>

      <SectionOptions lang={lang} tools={tools} engine={engine} hasSelection={vs.focus.kind !== 'body'} />
      <MusclePeel lang={lang} boot={boot} vs={vs} engine={engine} />
      <DetailOptions lang={lang} tools={tools} engine={engine} />
      <fieldset>
        <legend><label><input type="checkbox" checked={tools.labels} onChange={(e) => set({ labels: e.target.checked })} /> {t(lang, 'labels')}</label></legend>
        <div className="sub">{t(lang, 'labelsLayers')}</div>
        {boot.layers.map((l) => {
          const unavailable = vs.layers.find((s) => s.id === l.id)?.load === 'unavailable';
          return (
            <label key={l.id} className="row">
              <input type="checkbox" disabled={!tools.labels || unavailable} checked={tools.labelLayers[l.id] !== false} onChange={(e) => set({ labelLayers: { [l.id]: e.target.checked } })} /> {l.latin}
            </label>
          );
        })}
        <details>
          <summary>{t(lang, 'labelsCategories')}</summary>
          {categoriesByLayer.map((g) => g.cats.map((c) => {
            const key = `${g.id}|${c}`;
            return <label key={key} className="row small"><input type="checkbox" disabled={!tools.labels} checked={!tools.labelCategoriesOff.includes(key)} onChange={(e) => toggleCategory(key, e.target.checked)} /> {c}</label>;
          }))}
        </details>
      </fieldset>

      <fieldset>
        <legend>{t(lang, 'difficulty')}</legend>
        <select value={tools.difficulty} onChange={(e) => set({ difficulty: e.target.value as Difficulty })}>
          <option value="beginner">{t(lang, 'beginner')}</option>
          <option value="intermediate">{t(lang, 'intermediate')}</option>
          <option value="expert">{t(lang, 'expert')}</option>
        </select>
        <label className="row"><input type="checkbox" checked={tools.difficultyHidesModel} onChange={(e) => set({ difficultyHidesModel: e.target.checked })} /> {t(lang, 'hideInModel')}</label>
      </fieldset>

      <label className="row"><input type="checkbox" checked={tools.landmarks} onChange={(e) => set({ landmarks: e.target.checked })} /> {t(lang, 'landmarks')}</label>
      <label className="row"><input type="checkbox" checked={tools.ambientOcclusion} onChange={(e) => set({ ambientOcclusion: e.target.checked })} /> {t(lang, 'ao')}</label>
      <label className="row">{t(lang, 'quality')}
        <select value={vs.stats.quality} onChange={(e) => engine.setQuality(e.target.value as Quality)}>
          <option value="high">{t(lang, 'qHigh')}</option><option value="balanced">{t(lang, 'qBalanced')}</option><option value="low">{t(lang, 'qLow')}</option><option value="eco">{t(lang, 'qEco')}</option>
        </select>
      </label>

      <div className="btn-row">
        <button className="chip" onClick={() => void shot(false)}>{t(lang, 'screenshot')}</button>
        <button className="chip" onClick={() => void shot(true)}>{t(lang, 'screenshotTransparent')}</button>
      </div>
      {saved && <div className="sub">{t(lang, 'saved')}: {saved}</div>}

      <details className="landmark-tool">
        <summary>{t(lang, 'landmarkTool')}</summary>
        <div className="sub">{t(lang, 'landmarkHint')}</div>
        <select value={vs.landmarkEditKey ?? ''} onChange={(e) => engine.setLandmarkEdit(e.target.value || null)}>
          <option value="">{t(lang, 'landmarkNone')}</option>
          {vs.landmarkList.map((l) => <option key={l.key} value={l.key}>{l.latin}{l.placed ? ' ✓' : ''}</option>)}
        </select>
        {vs.landmarkEditKey && vs.landmarkList.find((l) => l.key === vs.landmarkEditKey)?.placed && (
          <button className="chip" onClick={() => engine.removeAnchor(vs.landmarkEditKey ?? '')}>{t(lang, 'landmarkRemove')}</button>
        )}
      </details>

      <details>
        <summary>{t(lang, 'experimentalWord')}</summary>
        <label className="row col">{t(lang, 'exposureWord')} ({tools.exposure.toFixed(2)})
          <input type="range" min={0.6} max={1.8} step={0.05} value={tools.exposure} onChange={(e) => set({ exposure: Number(e.target.value) })} />
        </label>
        <label className="row col">{t(lang, 'fovWord')} ({tools.fov}°)
          <input type="range" min={20} max={60} step={1} value={tools.fov} onChange={(e) => set({ fov: Number(e.target.value) })} />
        </label>
        <label className="row"><span>{t(lang, 'autoRotateWord')}</span><input type="checkbox" checked={tools.autoRotate} onChange={(e) => set({ autoRotate: e.target.checked })} /></label>
        <label className="row"><span>{t(lang, 'wireframeWord')}</span><input type="checkbox" checked={tools.wireframe} onChange={(e) => set({ wireframe: e.target.checked })} /></label>
        <button className="chip" onClick={() => set({ exposure: 1, fov: 32, autoRotate: false, wireframe: false })}>{t(lang, 'resetWord')}</button>
      </details>
    </div>
  );
}

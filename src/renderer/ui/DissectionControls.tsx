import { useMemo } from 'react';
import {BODY_PARTS} from '../../shared/bodyParts';
import type { Bootstrap } from '../../shared/types';
import type { ViewerEngine } from '../viewer/engine';
import type { ToolState, ViewerState } from '../viewer/state';
import { dissectionLevels, musclePlane } from '../viewer/dissection';
import type { Lang } from '../i18n';
import './dissection.css';

export function MusclePeel({ lang, boot, vs, engine }: { lang: Lang; boot: Bootstrap; vs: ViewerState; engine: ViewerEngine }) {
  const nl = lang === 'nl';
  const part=vs.tools.bodyPart;
  const muscles = useMemo(() => (boot.layers.find(l => l.id === 'muscles')?.structures ?? []).filter(s=>!part||s.bodyPart===part), [boot,part]);
  const levels = useMemo(() => dissectionLevels(muscles), [muscles]);
  const count = muscles.filter(s => musclePlane(s) !== undefined).length;
  const peel = vs.tools.musclePeel;
  const step = levels.filter(x => x <= peel).length;
  const change = (i: number) => {
    engine.setLayerVisible('muscles', true);
    engine.setTools({ musclePeel: i === 0 ? 0 : levels[i - 1]!, muscleDepth: 99 });
  };
  return <section className="dissect-controls" aria-label={nl ? 'Spierdissectie' : 'Muscle dissection'}>
    <strong>{nl ? 'Spieren laag voor laag' : 'Muscles layer by layer'}</strong>
    <label>{nl?'Regio van het model':'Model region'}
      <select style={{maxWidth:'100%',minHeight:44}} value={part??''} onChange={ev=>{
        engine.setTools({bodyPart:ev.target.value||null,musclePeel:0,muscleDepth:99,hideUnclassifiedMuscles:false});
        engine.setLayerVisible('muscles',true);
      }}><option value="">{nl?'Hele lichaam':'Whole body'}</option>{BODY_PARTS.map(b=><option key={b.id} value={b.id}>{nl?b.dutch:b.english}</option>)}</select>
    </label>
    {levels.length>0&&<input type="range" min={0} max={levels.length} step={1} value={step} onChange={ev=>change(Number(ev.target.value))} aria-label={nl?'Verwijderde spierlagen':'Removed muscle planes'}/>}
    <div className="dissect-step">
      <button type="button" className="chip" disabled={step === 0} onClick={() => change(step - 1)} aria-label={nl ? 'Laag terugplaatsen' : 'Restore layer'}>−</button>
      <output aria-live="polite">{step} / {levels.length} {nl ? 'verwijderd' : 'removed'}</output>
      <button type="button" className="chip" disabled={step === levels.length} onClick={() => change(step + 1)} aria-label={nl ? 'Volgende laag verwijderen' : 'Remove next layer'}>+</button>
    </div>
    {levels.map((level,i)=>{
      const plane=muscles.filter(s=>musclePlane(s)===level);
      return <details key={level}><summary style={{cursor:'pointer',paddingBlock:12}}>{nl?'Laag ':'Plane '}{level} · {plane.length} · {i<step?(nl?'verwijderd':'removed'):(nl?'behouden':'retained')}</summary>
        <button type="button" className="chip" onClick={()=>change(i)}>{nl?'Tot hier vrijleggen':'Expose this plane'}</button>
        <ul>{[...new Set(plane.map(s=>s.latin))].sort().map(n=><li key={n}>{n}</li>)}</ul>
      </details>;
    })}
    <button type="button" className="chip" onClick={() => { change(0); engine.setTools({ hideUnclassifiedMuscles: false }); }}>{nl ? 'Alle spieren herstellen' : 'Restore all muscles'}</button>
    <label className="row"><input type="checkbox" checked={vs.tools.hideUnclassifiedMuscles} onChange={e => engine.setTools({ hideUnclassifiedMuscles: e.target.checked })} />{nl ? 'Ongeclassificeerde structuren verbergen' : 'Hide unclassified structures'}</label>
    <small>{nl ? 'Diepte bekend voor' : 'Depth identified for'} {count}/{muscles.length}. {nl ? 'Overige structuren worden standaard behouden.' : 'Other structures remain visible by default.'}</small>
  </section>;
}

export function SectionOptions({ lang, tools, engine, hasSelection }: { lang: Lang; tools: ToolState; engine: ViewerEngine; hasSelection: boolean }) {
  const nl = lang === 'nl';
  return <div className="dissect-controls">
    <div className="dissect-buttons" role="group" aria-label={nl ? 'Doorsnedevlak' : 'Section plane'}>
      {([['y', nl ? 'Dwars' : 'Axial'], ['z', nl ? 'Frontaal' : 'Coronal'], ['x', nl ? 'Sagittaal' : 'Sagittal']] as const).map(([axis, label]) => <button type="button" key={axis} className={'chip' + (tools.clipEnabled && tools.clipAxis === axis ? ' on' : '')} aria-pressed={tools.clipEnabled && tools.clipAxis === axis} onClick={() => engine.setTools({ clipEnabled: true, clipAxis: axis, clipPosition: 0 })}>{label}</button>)}
    </div>
    <div className="dissect-buttons">
      <button type="button" className={'chip' + (tools.clipScope === 'body' ? ' on' : '')} aria-pressed={tools.clipScope === 'body'} onClick={() => engine.setTools({ clipScope: 'body' })}>{nl ? 'Lichaam' : 'Body'}</button>
      <button type="button" className={'chip' + (tools.clipScope === 'selection' ? ' on' : '')} disabled={!hasSelection} aria-pressed={tools.clipScope === 'selection'} onClick={() => engine.setTools({ clipScope: 'selection', clipEnabled: true, clipPosition: 0 })}>{nl ? 'Selectie' : 'Selection'}</button>
      <button type="button" className="chip" onClick={() => engine.setTools({ clipEnabled: false, clipPosition: 0, clipFlip: false, clipScope: 'body' })}>{nl ? 'Herstellen' : 'Reset'}</button>
    </div>
    <small>{nl ? 'Open anatomische snede, geen CT-beeld.' : 'Open anatomical cut, not a CT image.'}</small>
  </div>;
}

export function ExplodeOptions({ lang, tools, engine }: { lang: Lang; tools: ToolState; engine: ViewerEngine }) {
  const nl = lang === 'nl';
  return <div className="dissect-buttons">
    <button type="button" className={'chip' + (tools.explodePlaying ? ' on' : '')} aria-pressed={tools.explodePlaying} onClick={() => engine.setTools({ explodePlaying: !tools.explodePlaying })}>{tools.explodePlaying ? (nl ? 'Pauzeren' : 'Pause') : (nl ? 'Afspelen' : 'Play')}</button>
    <button type="button" className="chip" onClick={() => engine.setTools({ explodePlaying: false, explode: 0 })}>{nl ? 'Herstellen' : 'Reset'}</button>
  </div>;
}
export function DetailOptions({ lang, tools, engine }: { lang: Lang; tools: ToolState; engine: ViewerEngine }) {
  const nl = lang === 'nl';
  return <fieldset className="dissect-controls">
    <legend>{nl ? 'Modeldetail' : 'Model detail'}</legend>
    <div className="dissect-buttons" role="group" aria-label={nl ? 'Modeldetail' : 'Model detail'}>
      {([['auto', 'Auto'], ['full', nl ? 'Volledig' : 'Full'], ['overview', nl ? 'Overzicht' : 'Overview']] as const).map(([mode, label]) => <button key={mode} type="button" className={'chip' + (tools.detailMode === mode ? ' on' : '')} aria-pressed={tools.detailMode === mode} onClick={() => engine.setTools({ detailMode: mode })}>{label}</button>)}
    </div>
    <small>{nl ? 'Auto vereenvoudigt geschikte meshes op afstand; dichtbij blijft het originele model zichtbaar.' : 'Auto simplifies eligible meshes at a distance; original geometry is preserved up close.'}</small>
  </fieldset>;
}

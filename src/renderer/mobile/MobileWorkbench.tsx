// Mobile controls use the same engine and existing tools as the desktop viewer.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BODY_PARTS } from '../../shared/bodyParts';
import type { Bootstrap, Side, Structure } from '../../shared/types';
import type { Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import type { ViewerState } from '../viewer/state';
import { Icon } from '../ui/States';
import './workbench.css';
import { openStructureFlash } from '../lab/flashRequest';

type Page = 'quick' | 'move' | 'all';
type Scope = 'any' | 'selected' | 'region' | 'part';
type MoveApi = {
  setMoveMode?: (on: boolean) => void; isMoveMode?: () => boolean;
  setMoveGroup?: (ids: string[] | null) => void;
  resetMoves?: (ids?: string[]) => void; undoMove?:()=>boolean; redoMove?:()=>boolean;
  moveBy?: (ids: string[], x: number, y: number, z: number) => void;
  isolateMoveGroup?: (ids: string[]) => void; frameMoveGroup?: (ids: string[]) => boolean;
};
interface Props {
  lang: Lang; boot: Bootstrap; vs: ViewerState; engine: ViewerEngine;
  selectionId: string | null; selectionIds?: string[]; tools: ReactNode;
  onOpen: () => void; onQuiz: () => void; onFlash: () => void; onLearn: () => void;
}
const OPEN = 'vesalio:mobile-workbench';

export function MobileWorkbench({lang, boot, vs, engine, selectionId, selectionIds, tools, onOpen, onQuiz, onFlash, onLearn}: Props) {
  const nl = lang === 'nl', T = (a: string,b: string) => nl ? a : b;
  const api = engine as ViewerEngine & MoveApi;
  const [page,setPage] = useState<Page | null>(null);
  const [moving,setMoving] = useState(false);
  const [scope,setScope] = useState<Scope>('any');
  const [selected,setSelected] = useState<string | null>(selectionId);
  const [region,setRegion] = useState('');
  const [part,setPart] = useState<string>('membrum-superius');
  const [side,setSide] = useState<Side | 'all'>('all');
  const [step,setStep] = useState(0.02);
  const [notice,setNotice] = useState('');
  const launcher = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLButtonElement>(null);
  const all = useMemo(() => boot.layers.flatMap(l=>l.structures), [boot]);
  const byId = useMemo(() => new Map(all.map(s=>[s.id,s])),[all]);
  const target = selected ? byId.get(selected) : undefined;
  const ids = useMemo(() => {
    const matches = (s: Structure): boolean => {
      if (scope === 'selected') return selectionIds?.length ? selectionIds.includes(s.id) : s.id === selected;
      if (scope === 'region') return s.region === region && (side === 'all' || s.side === side);
      if (scope === 'part') return s.bodyPart === part && (side === 'all' || s.side === side);
      return false;
    };
    const out = new Set<string>(); const seen = new Set<string>();
    const expand = (id: string): void => { if (seen.has(id)) return; seen.add(id); const members = byId.get(id)?.members; if (members?.length) members.forEach(expand); else out.add(id); };
    all.filter(matches).forEach(s=>expand(s.id)); return [...out];
  }, [all, byId, scope, selected, region, part, side, selectionIds]);

  const open = (next: Page): void => {
    onOpen(); setNotice(''); setPage(next);
    if (!moving && !selectionId && next === 'move') setScope(selectionIds?.length?'selected':'any');
    if (!moving && selectionId) {
      const current = byId.get(selectionId);
      setSelected(selectionId); setRegion(current?.region ?? ''); setPart(current?.bodyPart ?? part);
      if (next === 'move') setScope('selected');
    }
  };
  useEffect(() => {
    const handler = () => open('move');
    window.addEventListener(OPEN,handler);
    return () => window.removeEventListener(OPEN,handler);
  });
  useEffect(() => () => { api.setMoveMode?.(false); api.setMoveGroup?.(null); },[api]);
  useEffect(() => {
    if (moving) {
      if (scope !== 'any' && !ids.length) { api.setMoveMode?.(false); setMoving(false); }
      else api.setMoveGroup?.(scope === 'any' ? null : ids);
    }
  },[api, moving, scope, ids]);
  useEffect(() => {
    if (!page) return;
    header.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setPage(null); launcher.current?.focus(); } };
    window.addEventListener('keydown',key,true);
    return () => window.removeEventListener('keydown',key,true);
  },[page]);

  const stop = () => { api.setMoveMode?.(false); api.setMoveGroup?.(null); setMoving(false); };
  const ensureGroup = async () => { const layers=[...new Set(ids.flatMap(id=>{const s=byId.get(id);return s?[s.layer]:[];}))];for(const l of layers)engine.setLayerVisible(l,true);await Promise.all(layers.map(l=>engine.ensureLayer(l))); };
  const start = () => {
    if (!api.setMoveMode || (scope !== 'any' && ids.length === 0)) return;
    api.setMoveGroup?.(scope === 'any' ? null : ids);
    api.setMoveMode(true);
    if (api.isMoveMode && !api.isMoveMode()) {
      setNotice(T('Sluit de quiz om onderdelen te slepen.', 'Exit the quiz to drag structures.'));
      return;
    }
    setMoving(true); setPage(null);
  };
  const restore = () => { api.resetMoves?.(); setNotice(T('Alle onderdelen zijn teruggezet.','All parts restored.')); };
  const reveal = () => { engine.showAll(); engine.setTools({bodyPart:null}); setNotice(''); };
  const go = (fn:()=>void) => { stop(); setPage(null); fn(); };
  const extra = (name: string) => go(()=>window.setTimeout(()=>window.dispatchEvent(new Event(name)),80));
  const moveBy = (x:number,y:number,z:number) => api.moveBy?.(ids,x*step,y*step,z*step);
  const changeScope = (next:Scope) => { setScope(next); setNotice(''); };
  const hasGroup = scope !== 'any' && ids.length > 0;
  const movingText = T('Sleep onderdeel','Drag part');
  useEffect(()=>{const root=document.documentElement;root.classList.toggle('m2-workbench-open',!!page);return()=>root.classList.remove('m2-workbench-open');},[page]);
  useEffect(()=>{const stopMove=()=>{api.setMoveMode?.(false);api.setMoveGroup?.(null);setMoving(false);setPage(null);};window.addEventListener('vesalio:mobile-stop-move',stopMove);return()=>window.removeEventListener('vesalio:mobile-stop-move',stopMove);},[api]);

  return <>
    <button ref={launcher} type="button" className="vs-mw-launch" aria-label={T('3D-gereedschap','3D tools')} aria-expanded={page!==null} onClick={()=>page?setPage(null):open('quick')}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16M9 3v6M15 9v6M8 15v6"/></svg>
    </button>
    {createPortal(<>
      {moving && !page && <div className="vs-mw-moving"><button type="button" onClick={()=>open('move')}>{movingText}</button><button type="button" aria-label={T('Ongedaan maken','Undo move')} onClick={()=>api.undoMove?.()}>↶</button><button type="button" aria-label={T('Opnieuw','Redo move')} onClick={()=>api.redoMove?.()}>↷</button><button type="button" onClick={stop}>{T('Klaar','Done')}</button></div>}
      {page && <section className="vs-mw" data-page={page} aria-label={T('3D-gereedschap','3D tools')}>
        <header className="vs-mw-head"><h2>{T('Gereedschap','Tools')}</h2><button ref={header} type="button" onClick={()=>{setPage(null);launcher.current?.focus();}} aria-label={T('Sluiten','Close')}><Icon name="close" size={22}/></button></header>
        <div className="vs-mw-tabs" role="group" aria-label={T('Gereedschapcategorie','Tool category')}>
          {([['quick',T('Snel','Quick')],['move',T('Verplaatsen','Move')],['all',T('Alle tools','All tools')]] as [Page,string][]).map(([id,label])=><button type="button" key={id} aria-pressed={page===id} onClick={()=>{setPage(id);setNotice('');}}>{label}</button>)}
        </div>
        <div className="vs-mw-content" key={page}>
          {page==='quick' && <>
            <h3>{T('3D-weergave','3D view')}</h3>
            <div className="vs-mw-grid">
              <button type="button" aria-pressed={vs.tools.xray} onClick={()=>engine.setTools({xray:!vs.tools.xray})}>{T('Röntgen','X-ray')}</button>
              <button type="button" aria-pressed={vs.tools.labels} onClick={()=>engine.setTools({labels:!vs.tools.labels})}>{T('Labels','Labels')}</button>
              <button type="button" aria-pressed={vs.tools.clipEnabled} onClick={()=>engine.setTools({clipEnabled:!vs.tools.clipEnabled})}>{T('Doorsnede','Section')}</button>
              <button type="button" aria-pressed={vs.tools.explode>0} onClick={()=>engine.setTools({explode:vs.tools.explode>0?0:0.65})}>{T('Uit elkaar','Exploded view')}</button>
              <button type="button" onClick={()=>{setPage('move'); if(selectionId)setScope('selected');}}>{T('Onderdelen verplaatsen','Move parts')}</button>
              <button type="button" onClick={reveal}>{T('Alles tonen','Show all')}</button>
              <button type="button" disabled={!selectionId} onClick={()=>go(()=>engine.focusDetail(selectionId!))}>{T('Focus op selectie','Focus selection')}</button>
              <button type="button" disabled={!selectionId} onClick={()=>go(()=>engine.openApart(selectionId!))}>{T('Isoleer selectie','Isolate selection')}</button>
              <button type="button" disabled={!vs.canBack} onClick={()=>engine.goBack()}>{T('Vorige weergave','Previous view')}</button>
              <button type="button" disabled={!vs.canForward} onClick={()=>engine.goForward()}>{T('Volgende weergave','Next view')}</button>
            </div>
            <h3>{T('Studie en extra functies','Study and extras')}</h3>
            <div className="vs-mw-grid">
              <button type="button" onClick={()=>go(onLearn)}>{T('Leermateriaal','Study material')}</button>
              <button type="button" onClick={()=>go(onQuiz)}>Quiz</button>
              <button type="button" onClick={()=>go(onFlash)}>Flashcards</button>
              <button type="button" disabled={!selectionId} onClick={()=>go(()=>openStructureFlash(selectionId!))}>{T('Kaarten van selectie','Selection cards')}</button>
              <button type="button" onClick={()=>extra('vesalio:reference')}>{T('Begrippenbank','Reference library')}</button>
              <button type="button" onClick={()=>extra('vesalio:study')}>Study+</button>
              <button type="button" className="vs-mw-wide" onClick={()=>extra('vesalio:extra')}>{T('Meten, tekenen, delen en opgeslagen weergaven','Measure, draw, share and saved views')}</button>
            </div>
          </>}
          {page==='move' && <>
            <p className="vs-mw-note">{T('Kies wat je wilt verplaatsen. Sleep het zichtbare deel met één vinger; vrije ruimte blijft voor de camera.','Choose what to move. Drag the visible part with one finger; empty space is for the camera.')}</p>
            <div className="vs-mw-grid" role="group" aria-label={T('Onderdeel kiezen','Choose part')}>
              {([['any',T('Los onderdeel','Any structure')],['selected',T('Selectie','Selection')],['region',T('Regio','Region')],['part',T('Lichaamsdeel','Body part')]] as [Scope,string][]).map(([id,label])=><button key={id} type="button" aria-pressed={scope===id} onClick={()=>changeScope(id)}>{label}</button>)}
            </div>
            {scope==='selected' && <p className="vs-mw-note">{selectionIds && selectionIds.length>1 ? selectionIds.length+' '+T('geselecteerde structuren','selected structures') : target ? (nl?target.dutch:target.latin) : T('Selecteer eerst een structuur in het 3D-model.','Select a structure in the 3D model first.')}</p>}
            {scope==='region' && <label>{T('Regio','Region')}<select value={region} onChange={e=>setRegion(e.target.value)}><option value="">{T('Kies een regio','Choose a region')}</option>{boot.regions.map(r=><option key={r.id} value={r.id}>{nl?r.dutch:r.latin}</option>)}</select></label>}
            {scope==='part' && <label>{T('Lichaamsdeel','Body part')}<select value={part} onChange={e=>setPart(e.target.value)}>{BODY_PARTS.map(b=><option key={b.id} value={b.id}>{nl?b.dutch:b.english}</option>)}</select></label>}
            {(scope==='part'||scope==='region') && <label>{T('Zijde','Side')}<select value={side} onChange={e=>setSide(e.target.value as Side|'all')}><option value="all">{T('Alle zijden','All sides')}</option><option value="sinister">{T('Links','Left')}</option><option value="dexter">{T('Rechts','Right')}</option><option value="midline">{T('Middellijn','Midline')}</option></select></label>}
            {scope!=='any' && <p className="vs-mw-note">{ids.length} {T('bijbehorende structuren','matching structures')}</p>}
            <button type="button" className="vs-mw-primary" disabled={!api.setMoveMode || (scope!=='any'&&!hasGroup)} onClick={moving?stop:start}>{moving?T('Stop verplaatsen','Stop moving'):T('Start slepen in 3D','Start dragging in 3D')}</button>
            {hasGroup && <>
              <div className="vs-mw-grid">
                <button type="button" disabled={!api.isolateMoveGroup} onClick={()=>{stop();setPage(null);void ensureGroup().then(()=>api.isolateMoveGroup?.(ids));}}>{T('Alleen dit tonen','Isolate group')}</button>
                <button type="button" onClick={()=>{stop();setPage(null);void ensureGroup().then(()=>api.frameMoveGroup?.(ids));}}>{T('Centreer groep','Center group')}</button>
              </div>
              <label>{T('Stapgrootte','Step size')}<select value={step} onChange={e=>setStep(Number(e.target.value))}><option value={0.01}>1 cm</option><option value={0.02}>2 cm</option><option value={0.05}>5 cm</option><option value={0.1}>10 cm</option></select></label>
              <div className="vs-mw-grid vs-mw-nudge">
                <button type="button" onClick={()=>moveBy(-1,0,0)}>X −</button><button type="button" onClick={()=>moveBy(1,0,0)}>X +</button>
                <button type="button" onClick={()=>moveBy(0,-1,0)}>Y −</button><button type="button" onClick={()=>moveBy(0,1,0)}>Y +</button>
                <button type="button" onClick={()=>moveBy(0,0,-1)}>Z −</button><button type="button" onClick={()=>moveBy(0,0,1)}>Z +</button>
              </div>
              <button type="button" onClick={()=>{api.resetMoves?.(ids);setNotice(T('Deze groep is teruggezet.','This group was restored.'));}}>{T('Zet deze groep terug','Restore this group')}</button>
            </>}
            <div className="vs-mw-grid">
              <button type="button" onClick={()=>setNotice(api.undoMove?.()?T('Verplaatsing ongedaan gemaakt.','Movement undone.'):T('Geen verplaatsing om terug te draaien.','No movement to undo.'))}>{T('Ongedaan maken','Undo move')}</button><button type="button" onClick={()=>setNotice(api.redoMove?.()?T('Verplaatsing opnieuw gedaan.','Movement redone.'):T('Geen verplaatsing om opnieuw te doen.','No movement to redo.'))}>{T('Opnieuw','Redo move')}</button><button type="button" onClick={restore}>{T('Alle posities herstellen','Restore all positions')}</button>
              <button type="button" onClick={reveal}>{T('Alles tonen','Show all')}</button>
            </div>
            <p className="vs-mw-note" role="status">{notice || T('Verplaatsingen zijn tijdelijk; anatomische gegevens worden niet gewijzigd.','Moves are temporary; anatomical data is not changed.')}</p>
          </>}
          {page==='all' && <>
            <h3>{T('Doorsnede','Section')}</h3>
            <button type="button" aria-pressed={vs.tools.clipEnabled} onClick={()=>engine.setTools({clipEnabled:!vs.tools.clipEnabled})}>{T('Doorsnede tonen','Show section')}</button>
            {vs.tools.clipEnabled&&<>
              <label>{T('As','Axis')}<select value={vs.tools.clipAxis} onChange={e=>engine.setTools({clipAxis:e.target.value as 'x'|'y'|'z'})}><option value="x">X · {T('Sagittaal','Sagittal')}</option><option value="y">Y · {T('Transversaal','Transverse')}</option><option value="z">Z · {T('Frontaal','Coronal')}</option></select></label>
              <label>{T('Positie','Position')}<input type="range" min={-1} max={1} step={.01} value={vs.tools.clipPosition} onChange={e=>engine.setTools({clipPosition:Number(e.target.value)})}/></label>
              <button type="button" aria-pressed={vs.tools.clipFlip} onClick={()=>engine.setTools({clipFlip:!vs.tools.clipFlip})}>{T('Keer zijde om','Flip side')}</button>
            </>}
            <h3>{T('Uit elkaar en transparantie','Explode and transparency')}</h3>
            <label>{T('Afstand','Distance')}<input type="range" min={0} max={1} step={.01} value={vs.tools.explode} onChange={e=>engine.setTools({explode:Number(e.target.value)})}/></label>
            <label>{T('Transparantie','Transparency')}<input type="range" min={0} max={1} step={.01} value={vs.tools.transparency} onChange={e=>engine.setTools({transparency:Number(e.target.value)})}/></label>
            <div className="vs-mw-grid"><button type="button" aria-pressed={vs.tools.explodePlaying} onClick={()=>engine.setTools({explodePlaying:!vs.tools.explodePlaying})}>{T('Afspelen','Play')}</button><button type="button" onClick={()=>engine.setTools({explode:0,transparency:0,clipEnabled:false})}>{T('Herstellen','Reset')}</button></div>
            <h3>{T('Camera en labels','Camera and labels')}</h3>
            <div className="vs-mw-grid"><button type="button" aria-pressed={vs.tools.autoZoom} onClick={()=>engine.setTools({autoZoom:!vs.tools.autoZoom})}>Autozoom</button><button type="button" aria-pressed={vs.tools.autoRotate} onClick={()=>engine.setTools({autoRotate:!vs.tools.autoRotate})}>{T('Draaien','Rotate')}</button><button type="button" aria-pressed={vs.tools.labels} onClick={()=>engine.setTools({labels:!vs.tools.labels})}>{T('Namen','Labels')}</button><button type="button" aria-pressed={vs.tools.landmarks} onClick={()=>engine.setTools({landmarks:!vs.tools.landmarks})}>{T('Botpunten','Landmarks')}</button></div>
            <details className="vs-mw-all"><summary>{T('Geavanceerde instellingen','Advanced settings')}</summary>{tools}</details>
          </>}
        </div>
      </section>}
    </>, document.body)}
  </>;
}

export function openMobileMove(): void { window.dispatchEvent(new Event(OPEN)); }

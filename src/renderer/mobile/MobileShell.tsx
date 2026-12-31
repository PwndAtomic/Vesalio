// Mobile workspace: independent navigation, search and layer controls, backed by the shared anatomical viewer.
import { lazy,Suspense,useEffect,useMemo,useRef,useState,type ReactNode } from 'react';
import type { Bootstrap,LayerId,Settings,Structure } from '../../shared/types';
import { BODY_PARTS } from '../../shared/bodyParts';
import { t,type Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import type { ViewerState } from '../viewer/state';
import { tissueColor } from '../viewer/tissue';
import { Icon } from '../ui/States';
import { LayersPicker } from '../ui/LayersPicker';
import { KitIcon } from '../ui/kit/Icon';
import { offlineSupported,showOfflineModal } from '../extras/offline';
import { autoQualityEnabled,setAutoQualityEnabled } from '../extras/autoQuality';
import { undo,redo } from '../extras/undo';
import { MobileAnatomyLinks } from './MobileAnatomyLinks';
import { MobileStudyPlanner } from './MobileStudyPlanner';
import '../layersDock.css';
import { BottomSheet } from './BottomSheet';
import { buzz,hapticsOn,setHaptics } from './haptics';
import { buildSearchDocs, SearchIndex, type SearchFilters } from '../search/searchIndex';
import { mobileInsets, keyboardInset, sideWorkspace } from './layout';
import { setMobile } from './mobileFlag';
import { openStructureFlash } from '../lab/flashRequest';
import { openRate,shareApp } from '../extras/rate';
import { openFeedback } from '../extras/feedback';
import { MobileWorkbench,openMobileMove } from './MobileWorkbench';
import './mobile.css';
const CourseTab=lazy(()=>import('../ui/CourseTab').then(m=>({default:m.CourseTab})));
const CtTab=lazy(()=>import('../ui/CtTab').then(m=>({default:m.CtTab})));
const EarTab=lazy(()=>import('../ui/EarTab').then(m=>({default:m.EarTab})));
const MrcsTab=lazy(()=>import('../ui/MrcsTab').then(m=>({default:m.MrcsTab})));
const NerveMapTab=lazy(()=>import('../ui/NerveMapTab').then(m=>({default:m.NerveMapTab})));
const AnatomyLab=lazy(()=>import('../ui/AnatomyLab').then(m=>({default:m.AnatomyLab})));
const AtlasHub=lazy(()=>import('../ui/AtlasHub').then(m=>({default:m.AtlasHub})));
export interface ShellProps {
  lang:Lang;boot:Bootstrap;vs:ViewerState;engine:ViewerEngine;mode:'explore'|'quiz'|'flash';
  selectionId:string|null;nameDisplay:Settings['nameDisplay'];
  layers:ReactNode;info:ReactNode;tools:ReactNode;modePanel:ReactNode;
  onSearch:()=>void;onQuiz:()=>void;onFlash:()=>void;onSettings:()=>void;onAbout:()=>void;onLanguage:()=>void;onTour:()=>void;
}
type Sheet='layers'|'study'|'atlas'|'labs'|'more'|'info'|'quiz'|'search'|'view'|'list'|'context'|'selection'|'relations';
const views=[['ventral','Ventraal','Ventral'],['dorsal','Dorsaal','Dorsal'],['lateral-right','Rechts','Right'],['lateral-left','Links','Left'],['cranial','Craniaal','Cranial'],['caudal','Caudaal','Caudal']] as const;
const model=()=>{try{return localStorage.getItem('osteo.modelSet')==='bodyparts3d'?'BodyParts3D':'Z-Anatomy';}catch{return 'Z-Anatomy';}};
const switchModel=()=>{try{localStorage.setItem('osteo.modelSet',model()==='Z-Anatomy'?'bodyparts3d':'z-anatomy');location.reload();}catch{/* storage unavailable */}};
const colors:Partial<Record<LayerId,string>>={skeleton:'#c8ba9d',joints:'#a9c4d8',ligaments:'#d9c995',muscles:'#b35b5d',vessels:'#d74449',nerves:'#e0bd48',organs:'#c97a70',skin:'#bd8d77',insertions:'#ee9159',bodyregions:'#78a3b8',reference:'#9d93ba'};

function MobileLayers({p,onList}:{p:ShellProps;onList:()=>void}){
 const {lang,boot,engine,vs}=p;const nl=lang==='nl';
 return <div className="m2-pad m2-layer-browser">
 <label className="m2-field"><span>{nl?'Lichaamsdeel':'Body region'}</span><select aria-label={nl?'Lichaamsdeel':'Body region'} value={vs.tools.bodyPart??''} onChange={e=>engine.setTools({bodyPart:e.target.value||null})}><option value="">{nl?'Hele lichaam':'Whole body'}</option>{BODY_PARTS.map(b=><option key={b.id} value={b.id}>{nl?b.dutch:b.english}</option>)}</select></label>
 <LayersPicker lang={lang} boot={boot} vs={vs} engine={engine} onChoose={()=>undefined}/>
 <button className="m2-wide" onClick={onList}>{nl?'Regio’s, favorieten en structuurlijst':'Regions, favourites and structure list'}</button>
 </div>;
}
type ContextHit={id:string;latin:string;dutch:string;layer:string};
const RECENT='osteo.m2.recent';
function readRecent():string[]{try{const v=JSON.parse(localStorage.getItem(RECENT)||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string').slice(0,12):[];}catch{return [];}}
function preference(key:string,fallback=false):boolean{try{const v=localStorage.getItem(key);return v===null?fallback:v==='1';}catch{return fallback;}}
export function MobileShell(p:ShellProps){
 const {lang,engine,mode,vs,selectionId}=p; const nl=lang==='nl',T=(a:string,b:string)=>nl?a:b;
 const [sheet,setSheet]=useState<Sheet|null>(null),[snap,setSnap]=useState(1),[height,setHeight]=useState(0),[query,setQuery]=useState(''),[filter,setFilter]=useState('all'),[error,setError]=useState(''),[pending,setPending]=useState<string|null>(null),[,bump]=useState(0);
 const [landmarks,setLandmarks]=useState(false);
 useEffect(()=>{engine.setMobileLandmarks(landmarks);return()=>engine.setMobileLandmarks(false);},[engine,landmarks]);
 const [limit,setLimit]=useState(60);const [lesson,setLesson]=useState<'course'|'ct'|'ear'|'mrcs'|'nerves'|null>(null);const [view,setView]=useState<string>('ventral');const [recent,setRecent]=useState(readRecent),[side,setSide]=useState('all'),[region,setRegion]=useState('all'),[group,setGroup]=useState<string[]>([]),[hits,setHits]=useState<ContextHit[]>([]),[compact,setCompact]=useState(true),[focusMode,setFocusMode]=useState(false),[leftHand,setLeftHand]=useState(()=>preference('osteo.m2.leftHand')),[zoomSensitivity,setZoomSensitivity]=useState(()=>{try{const n=Number(localStorage.getItem('osteo.zoomSens')||1);return n>=.5&&n<=2?n:1;}catch{return 1;}});const top=useRef<HTMLElement>(null),nav=useRef<HTMLElement>(null),peek=useRef<HTMLElement>(null),input=useRef<HTMLInputElement>(null),token=useRef(0);
 const all=useMemo(()=>p.boot.layers.flatMap(l=>l.structures),[p.boot]);const searchIndex=useMemo(()=>new SearchIndex(buildSearchDocs(p.boot.layers,p.boot.landmarks,p.boot.regions)),[p.boot]);const byId=useMemo(()=>new Map(all.map(s=>[s.id,s])),[all]);const sel=selectionId?byId.get(selectionId):undefined;
 const toggleGroup=(id:string)=>setGroup(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);
 const compareIds = [...new Set([...group,...(selectionId?[selectionId]:[])])];
 const compareItems = compareIds.map(id=>byId.get(id)).filter((s):s is Structure=>!!s);
 const compareFields: [string,(s:Structure)=>string|null|undefined][]=[
   [T('Systeem','System'),s=>{const layer=p.boot.layers.find(l=>l.id===s.layer);return nl?layer?.dutch:layer?.english;}],
   [T('Regio','Region'),s=>{const r=p.boot.regions.find(x=>x.id===s.region);return nl?r?.dutch:r?.english;}],
   [T('Oorsprong','Origin'),s=>s.attachments?.origin],
   [T('Aanhechting','Insertion'),s=>s.attachments?.insertion],
   [T('Werking','Action'),s=>s.attachments?.action],
   [T('Innervatie','Innervation'),s=>s.innervation],
   [T('Bloedtoevoer','Blood supply'),s=>s.bloodSupply],
   [T('Verloop','Course'),s=>s.course]
 ];
 const groupIds=useMemo(()=>group.length?group:selectionId?[selectionId]:[],[group,selectionId]);
 const name=(s:Structure)=>p.nameDisplay==='dutch'&&s.dutch!==s.latin?s.dutch:s.latin;
 const setTokenSafe=()=>{token.current++;setPending(null);};
 const open=(id:Sheet,level=1)=>{window.dispatchEvent(new Event('vesalio:mobile-stop-move'));buzz('tap');setError('');setSnap(level);setTokenSafe();setLesson(null);setSheet(s=>s===id?null:id);};
 const close=()=>{token.current++;setPending(null);setError('');setSheet(null);setLesson(null);};
 const exitStudy=()=>{if(mode!=='explore')(mode==='quiz'?p.onQuiz:p.onFlash)();};
 const go=(fn:()=>void)=>{close();fn();};
 const event=(id:string)=>go(()=>window.dispatchEvent(new Event(id)));
 const filtered=filter!=='all'||side!=='all'||region!=='all';
 const matches=useMemo(()=>{const filters:SearchFilters={kind:'structure',layer:filter==='all'?undefined:filter,side:side as SearchFilters['side'],region:region==='all'?undefined:region};const result=query.trim()?searchIndex.search(query,limit+1,filters):filtered?searchIndex.browse(filters,limit+1):[];return result.flatMap(h=>{const s=byId.get(h.doc.structureId);return s?[s]:[];});},[searchIndex,byId,query,filter,side,region,filtered,limit]);
 useEffect(()=>setLimit(60),[query,filter,side,region]);
 const select=async(s:Structure)=>{
  const ticket=++token.current;setPending(s.id);setError('');
  try{
   const seen=new Set<string>(),members:Structure[]=[];
   const expand=(item:Structure)=>{if(seen.has(item.id))return;seen.add(item.id);members.push(item);for(const id of item.members??[]){const child=byId.get(id);if(child)expand(child);}};
   expand(s);
   const layers=[...new Set(members.map(x=>x.layer))];await Promise.all(layers.map(l=>engine.ensureLayer(l)));
   if(ticket!==token.current)return;
   if(layers.some(l=>engine.layerFailed(l))){setError(T('Laag laden mislukt. Controleer je verbinding en tik opnieuw op het resultaat.','Layer failed to load. Check your connection and tap the result again.'));return;}
   if(!members.some(item=>engine.hasEntry(item.id))){setError(T('Geen 3D-model beschikbaar voor deze structuur.','No 3D mesh available for this structure.'));return;}
   for(const l of layers)engine.setLayerVisible(l,true);
   engine.revealStructures(members.map(item=>item.id));
   setRecent(v=>{const next=[s.id,...v.filter(x=>x!==s.id)].slice(0,12);try{localStorage.setItem(RECENT,JSON.stringify(next));}catch{/* storage unavailable */}return next;});
   setSheet(null);setLesson(null);
   requestAnimationFrame(()=>requestAnimationFrame(()=>{if(ticket===token.current){const fr=mobileInsets();engine.setViewInsets(fr.top,fr.bottom);engine.focusDetail(s.id);}}));
  }catch{if(ticket===token.current)setError(T('Model kon niet geladen worden.','Model could not be loaded.'));}finally{if(ticket===token.current)setPending(null);}
 };
 useEffect(()=>{document.documentElement.classList.add('m2','vesalio-mobile');return()=>{document.documentElement.classList.remove('m2','vesalio-mobile');};},[]);
 useEffect(()=>{const handle=(e:Event)=>{if(mode!=='explore'||sheet||lesson)return;const detail=(e as CustomEvent<ContextHit[]>).detail;if(!Array.isArray(detail)||!detail.length)return;setHits(detail);setSnap(1);setSheet('context');buzz('select');};window.addEventListener('vesalio:mobile-context',handle);return()=>window.removeEventListener('vesalio:mobile-context',handle);},[mode,sheet,lesson]);
 useEffect(()=>{if(selectionId)buzz('select');setCompact(true);},[selectionId]);
 useEffect(()=>{const root=document.documentElement;root.classList.toggle('m2-focus',focusMode);root.classList.toggle('m2-left-hand',leftHand);return()=>{root.classList.remove('m2-focus','m2-left-hand');};},[focusMode,leftHand]);
 useEffect(()=>{rootLayout();function rootLayout(){const root=document.documentElement;const sideLayout=sideWorkspace();root.classList.toggle('m2-side',sideLayout);root.classList.toggle('m2-panel-open',sideLayout&&!!(sheet||lesson));}window.addEventListener('resize',rootLayout);return()=>{window.removeEventListener('resize',rootLayout);document.documentElement.classList.remove('m2-side','m2-panel-open');};},[sheet,lesson]);
 useEffect(()=>{if(mode!=='explore'){window.dispatchEvent(new Event('vesalio:mobile-stop-move'));setFocusMode(false);setTokenSafe();setLesson(null);setSheet('quiz');setSnap(2);}else setSheet(s=>s==='quiz'?null:s);},[mode]);
 useEffect(()=>{if(!selectionId)setSheet(s=>s==='info'||s==='relations'?null:s);},[selectionId]);
 useEffect(()=>{if(sheet==='search'){const id=requestAnimationFrame(()=>input.current?.focus());return()=>cancelAnimationFrame(id);}},[sheet]);
 useEffect(()=>{const esc=(e:KeyboardEvent)=>{if(e.key==='Escape'&&(sheet||lesson)&&!document.querySelector('.modal-backdrop')){e.preventDefault();e.stopImmediatePropagation();if(sheet==='quiz')exitStudy();else close();}};window.addEventListener('keydown',esc,true);return()=>window.removeEventListener('keydown',esc,true);},[sheet,lesson,mode]);
 useEffect(()=>{const route=(e:Event)=>{const target=(e as CustomEvent<string>).detail;if(mode!=='explore')return;if(target==='quiz')go(p.onQuiz);else if(target==='flash')go(p.onFlash);else if(target==='atlas'||target==='study'||target==='view') {setLesson(null);setSheet(target);setSnap(2);setTokenSafe();}else if(['course','ct','ear','mrcs','nerves'].includes(target)){close();setLesson(target as NonNullable<typeof lesson>);}};window.addEventListener('vesalio:mobile-navigate',route);return()=>window.removeEventListener('vesalio:mobile-navigate',route);},[mode,p.onQuiz,p.onFlash]);
 useEffect(()=>{const root=document.documentElement;let frame=0;let previous='';const update=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{root.style.setProperty('--m2-keyboard-inset',keyboardInset()+'px');const fr=mobileInsets();const key=fr.top+':'+fr.bottom;if(key!==previous){previous=key;engine.setViewInsets(fr.top,fr.bottom);}});};const ro=new ResizeObserver(update);const observe=()=>{ro.disconnect();for(const el of document.querySelectorAll('.viewer-canvas,.m2-top,.m2-tabs,.m2-sheet,.m2-peek,.vs-mw,.vs-mw-moving,.crs-sheet,.tl-sheet'))ro.observe(el);update();};const mo=new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n instanceof Element&&(n.matches('.vs-mw,.vs-mw-moving,.crs-sheet,.tl-sheet')||n.querySelector('.vs-mw,.crs-sheet,.tl-sheet')))))observe();});mo.observe(document.body,{childList:true,subtree:true});observe();visualViewport?.addEventListener('resize',update);visualViewport?.addEventListener('scroll',update);window.addEventListener('resize',update);return()=>{cancelAnimationFrame(frame);ro.disconnect();mo.disconnect();visualViewport?.removeEventListener('resize',update);visualViewport?.removeEventListener('scroll',update);window.removeEventListener('resize',update);};},[engine,sheet,height,selectionId,mode,focusMode,compact,lesson]);
 const btn=(label:string,icon:string,fn:()=>void,disabled=false)=><button type="button" className="m2-action" onClick={fn} disabled={disabled}><Icon name={icon} size={19}/><span>{label}</span></button>;
 const title:Record<Sheet,string>={layers:T('Lagen','Layers'),study:T('Studeren','Study'),atlas:'Atlas',labs:'Labs',more:T('Meer','More'),info:sel?name(sel):'Info',quiz:mode==='quiz'?'Quiz':'Flashcards',search:T('Zoeken','Search'),view:T('Weergave','View'),list:T('Structuurlijst','Structure list'),context:T('Onder je vinger','Under your finger'),selection:T('Selectie','Selection'),relations:T('Anatomische relaties','Anatomical relationships')};
 const tabs=[['explore',T('Verken','Explore'),'box'],['study',T('Studeren','Study'),'presentation'],['labs','Labs','box'],['layers',T('Lagen','Layers'),'layers'],['more',T('Meer','More'),'gear']] as const;
 return <>
 {focusMode&&<button className="m2-focus-exit" onClick={()=>setFocusMode(false)}>{T('Toon bediening','Show controls')}</button>}
 <header className="m2-top" ref={top}>
 <button className="m2-btn" aria-label={t(lang,'back')} disabled={!vs.canBack} onClick={()=>engine.goBack()}>‹</button>
 <button className="m2-search-trigger" onClick={()=>open('search',2)}><Icon name="search" size={19}/><span>{sel?name(sel):T('Zoek anatomie','Search anatomy')}</span></button>
 <MobileWorkbench lang={lang} boot={p.boot} vs={vs} engine={engine} selectionId={selectionId} selectionIds={groupIds} tools={p.tools} onOpen={close} onQuiz={p.onQuiz} onFlash={p.onFlash} onLearn={()=>open('study',2)}/>
 </header>
 {mode==='explore'&&!sheet&&!lesson&&(vs.hiddenCount>0||vs.isolated||vs.tools.musclePeel>0||vs.tools.hideUnclassifiedMuscles||vs.tools.bodyPart||!!vs.tools.anatomyGroupsOff?.length)&&<div className="m2-viewbar"><button onClick={()=>{engine.showAll();engine.setTools({bodyPart:null,anatomyGroupsOff:[],musclePeel:0,hideUnclassifiedMuscles:false,muscleDepth:99});}}>{T('Alles tonen','Show all')}</button></div>}
 {sel&&!sheet&&!lesson&&mode==='explore'&&<section ref={peek} className={'m2-peek'+(compact?' compact':'')} aria-label={name(sel)}>
 <div className="m2-peek-main"><button className="m2-selection" onClick={()=>open('info',1)}><i style={{background:'#'+(tissueColor(sel.layer,sel)??0xc97a70).toString(16).padStart(6,'0')}}/><span><strong>{name(sel)}</strong><small>{nl&&sel.dutch!==sel.latin?sel.dutch:sel.category}</small></span><span>›</span></button><button className="m2-x" aria-expanded={!compact} aria-label={T('Selectie-acties','Selection actions')} onClick={()=>setCompact(v=>!v)}>{compact?'+':'−'}</button><button className="m2-x" onClick={()=>engine.deselect()} aria-label={T('Selectie sluiten','Clear selection')}>×</button></div>
 <div className="m2-actions">{btn(T('Focus','Focus'),'box',()=>{setCompact(true);const id=sel.id;const ticket=++token.current;requestAnimationFrame(()=>requestAnimationFrame(()=>{if(ticket!==token.current)return;const fr=mobileInsets();engine.setViewInsets(fr.top,fr.bottom);engine.focusDetail(id);}));})}{btn(T('Apart','Isolate'),'layers',()=>engine.openApart(sel.id))}{btn(T('Verplaats','Move'),'command',openMobileMove)}{btn(T('Kaarten','Cards'),'check',()=>openStructureFlash(sel.id))}{btn(T('Verberg','Hide'),'close',()=>engine.hideStructure(sel.id))}{btn(T('Meer','More'),'info',()=>open('selection'))}</div></section>}
 {sheet&&<BottomSheet key={sheet} title={title[sheet]} full={sheet==='search'} language={lang} snap={snap} onSnap={setSnap} onHeight={setHeight} onClose={sheet==='quiz'?exitStudy:close}>
 {sheet==='layers'&&<MobileLayers p={p} onList={()=>open('list',2)}/>}
 {sheet==='list'&&<div className="m2-embedded">{p.layers}</div>}
 {sheet==='info'&&<div className="m2-embedded">{p.info}<button className="m2-wide" onClick={()=>open('relations')}>{T('Anatomische relaties','Anatomical relationships')}</button></div>}
 {sheet==='context'&&<div className="m2-pad"><p className="m2-status">{T('Kies een structuur of voeg meerdere toe aan je selectie.','Choose a structure or add several to your selection.')}</p>{hits.map(h=><div className="m2-context-row" key={h.id}><button onClick={()=>{const s=byId.get(h.id);if(s)void select(s);}}>{h.latin}</button><button aria-pressed={group.includes(h.id)} aria-label={T('Voeg toe aan selectie','Add to selection')+': '+h.latin} onClick={()=>toggleGroup(h.id)}>{group.includes(h.id)?'✓':'+'}</button></div>)}<button className="m2-wide" onClick={()=>open('selection')}>{T('Selectie beheren','Manage selection')} ({group.length})</button></div>}
 {sheet==='selection'&&<div className="m2-pad"><div className="m2-grid">{btn(selectionId&&group.includes(selectionId)?T('Verwijder uit groep','Remove from group'):T('Voeg selectie toe','Add current selection'),'check',()=>selectionId&&toggleGroup(selectionId),!selectionId)}{btn(T('Verplaats groep','Move group'),'command',()=>go(openMobileMove),!groupIds.length)}{btn(T('Centreer','Center'),'box',()=>go(()=>{if(sel)engine.focusDetail(sel.id);}),!sel)}{btn(T('Relaties','Relationships'),'layers',()=>open('relations'),!sel)}</div>{compareItems.length===2?<section className="m2-comparison">
   <h3>{T('Vergelijk structuren','Compare structures')}</h3>
   <div>{compareItems.map(s=><button key={s.id} disabled={pending!==null} onClick={()=>void select(s)}>{s.latin} {s.side!=='midline'&&t(lang,s.side)}<small>{T('Toon in 3D','Show in 3D')}</small></button>)}</div>
   {compareFields.map(([key,get])=>compareItems.some(get)?<section key={key}><h4>{key}</h4><div>{compareItems.map(s=><span key={s.id}>{get(s)||'—'}</span>)}</div></section>:null)}
 </section>:compareItems.length<2?<p className="m2-status">{T('Voeg een structuur toe en kies daarna een tweede op het model om ze te vergelijken.','Add one structure and select another on the model to compare them.')}</p>:null}{group.map(id=><div className="m2-context-row" key={id}><span>{byId.get(id)?.latin??id}</span><button aria-label={T('Verwijder','Remove')} onClick={()=>toggleGroup(id)}>×</button></div>)}{sel&&<label className="m2-field">{T('Doorzichtigheid van structuur','Structure opacity')} <output>{Math.round((vs.tools.structureOpacity?.[sel.id]??1)*100)}%</output><input type="range" min={.05} max={1} step={.05} value={vs.tools.structureOpacity?.[sel.id]??1} onChange={e=>engine.setStructureOpacity(sel.id,Number(e.target.value))}/></label>}<div className="m2-grid"><button onClick={()=>{setGroup([]);}}>{T('Selectie leegmaken','Clear group')}</button><button onClick={()=>engine.setTools({structureOpacity:{}})}>{T('Herstel transparantie','Reset opacity')}</button></div></div>}
 {sheet==='relations'&&sel&&<MobileAnatomyLinks lang={lang} boot={p.boot} selected={sel} engine={engine} onSelect={s=>void select(s)}/>}
 {sheet==='quiz'&&<div className="m2-embedded">{p.modePanel}</div>}
 {sheet==='search'&&<div className="m2-pad"><div className="m2-search-row"><input ref={input} type="search" value={query} onChange={e=>{if(pending)setTokenSafe();setError('');setQuery(e.target.value);}} onKeyDown={e=>{if(e.key==='Enter'&&matches[0]&&!pending){e.preventDefault();void select(matches[0]);}}} placeholder={T('Latijnse, Nederlandse of Engelse naam','Latin, Dutch or English name')} aria-label={T('Zoek structuur','Find structure')}/></div><select value={filter} onChange={e=>setFilter(e.target.value)} aria-label={T('Systeem','System')}><option value="all">{T('Alle systemen','All systems')}</option>{p.boot.layers.map(l=><option key={l.id} value={l.id}>{nl?l.dutch:l.english}</option>)}</select>
 <div className="m2-grid"><select aria-label={T('Regio','Region')} value={region} onChange={e=>setRegion(e.target.value)}><option value="all">{T('Alle regio’s','All regions')}</option>{p.boot.regions.map(r=><option key={r.id} value={r.id}>{nl?r.dutch:r.english}</option>)}</select><select aria-label={T('Zijde','Side')} value={side} onChange={e=>setSide(e.target.value)}><option value="all">{T('Alle zijden','All sides')}</option>{(['dexter','sinister','midline'] as const).map(s=><option key={s} value={s}>{t(lang,s)}</option>)}</select></div>
 {!query.trim()&&!filtered&&recent.length>0&&<><div className="m2-section-label">{T('Recent gezocht','Recent searches')}</div><div className="m2-results">{recent.flatMap(id=>{const s=byId.get(id);return s?[<button key={id} onClick={()=>void select(s)}><i style={{background:colors[s.layer]??'#999'}}/><span>{s.latin}</span><span>›</span></button>]:[]})}</div><button className="m2-wide" onClick={()=>{setRecent([]);try{localStorage.removeItem(RECENT);}catch{/* storage unavailable */}}}>{T('Geschiedenis wissen','Clear history')}</button></>}
 <p className="m2-status" role="status">{pending?T('Model laden…','Loading model…'):error|| ((query.trim()||filtered)?Math.min(limit,matches.length)+(matches.length>limit?'+':'')+' '+T('resultaten','results'):T('Typ een anatomische naam.','Enter an anatomical name.'))}</p>
 <div className="m2-results">{matches.slice(0,limit).map(s=><button disabled={pending!==null} key={s.id} onClick={()=>void select(s)}><i style={{background:colors[s.layer]??'#999'}}/><span><b>{s.latin} {s.side!=='midline'?' · '+t(lang,s.side):''}</b><small>{nl&&s.dutch!==s.latin?s.dutch:s.category}</small></span><span>›</span></button>)}</div>{matches.length>limit&&<button className="m2-wide" onClick={()=>setLimit(n=>n+60)}>{T('Meer resultaten','More results')}</button>}{filtered&&<button className="m2-wide" onClick={()=>{setFilter('all');setRegion('all');setSide('all');}}>{T('Filters wissen','Clear filters')}</button>}<button className="m2-wide" onClick={()=>go(p.onSearch)}>{T('Uitgebreid zoeken en opdrachten','Advanced search and commands')}</button></div>}
 {sheet!=='search'&&error&&<p className="m2-status" role="alert">{error}</p>}{sheet==='study'&&<div className="m2-pad"><MobileStudyPlanner lang={lang} onPractice={()=>go(p.onFlash)} onQuiz={()=>go(p.onQuiz)} onProgress={()=>event('vesalio:study')}/><div className="m2-section-label">{T('Oefenen','Practice')}</div><div className="m2-grid">{btn('Quiz','presentation',()=>go(p.onQuiz))}{btn('Flashcards','check',()=>go(p.onFlash))}{btn('Study+','star',()=>event('vesalio:study'))}{btn(T('Begrippenbank','Reference library'),'info',()=>event('vesalio:reference'))}{btn(T('Praktijk en examens','Practice and exams'),'layers',()=>event('vesalio:study'))}{btn(T('Kaarten van selectie','Selection cards'),'check',()=>sel&&go(()=>openStructureFlash(sel.id)),!sel)}</div><div className="m2-section-label">{T('Anatomische leermodules','Anatomy learning modules')}</div><div className="m2-grid">{([['course',T('Cursus en labs','Course and labs')],['ct','CT / MRI'],['ear',T('Oor in 3D','3D ear')],['mrcs','MRCS'],['nerves',T('Zenuwkaarten','Nerve maps')]] as const).map(([id,label])=><button key={id} onClick={()=>{close();setLesson(id);}}>{label}</button>)}</div><button className="m2-wide" onClick={()=>open('view')}>{T('Kies lichaamsdeel en richting','Choose region and direction')}</button></div>}
 {sheet==='atlas'&&<div className="m2-embedded m2-atlas"><Suspense fallback={<p>{T('Atlas laden…','Loading atlas…')}</p>}><AtlasHub lang={lang} boot={p.boot} engine={engine} onClose={close} onShow3D={id=>{const s=byId.get(id);if(s)void select(s);}}/></Suspense></div>}
 {sheet==='labs'&&<div className="m2-embedded m2-atlas"><Suspense fallback={<p role="status">{T('Labs laden…','Loading labs…')}</p>}><AnatomyLab lang={lang} boot={p.boot} engine={engine} onClose={close} onShow3D={id=>{const s=byId.get(id);if(s)void select(s);}}/></Suspense></div>}
 {sheet==='view'&&<div className="m2-pad"><div className="m2-section-label">{T('Lichaamsdeel','Body part')}</div><div className="m2-grid"><button aria-pressed={!vs.tools.bodyPart} onClick={()=>engine.setTools({bodyPart:null})}>{T('Alles','All')}</button>{BODY_PARTS.map(b=><button key={b.id} aria-pressed={vs.tools.bodyPart===b.id} onClick={()=>engine.setTools({bodyPart:b.id})}>{nl?b.dutch:b.english}</button>)}</div><div className="m2-section-label">{T('Richting','Direction')}</div><div className="m2-grid">{views.map(([id,a,b])=><button key={id} aria-pressed={view===id} onClick={()=>{setView(id);engine.studyView(id);}}>{T(a,b)}</button>)}</div><div className="m2-section-label">{T('Model','Model')}</div><div className="m2-grid"><button aria-pressed={vs.tools.labels} onClick={()=>engine.setTools({labels:!vs.tools.labels})}>{T('Namen','Labels')}</button><button aria-pressed={vs.tools.autoZoom} onClick={()=>engine.setTools({autoZoom:!vs.tools.autoZoom})}>Autozoom</button><button aria-pressed={landmarks} onClick={()=>{if(!vs.tools.landmarks)engine.setTools({landmarks:true});setLandmarks(v=>!v);}}>{T('Oriëntatiepunten van selectie','Selected landmarks')}</button><button aria-pressed={vs.tools.xray} onClick={()=>engine.setTools({xray:!vs.tools.xray})}>{T('Röntgen','X-ray')}</button><button onClick={()=>{close();if(sel)engine.focusDetail(sel.id);else engine.backToBody();}}>{T('Centreer','Center')}</button></div></div>}
 {sheet==='more'&&<div className="m2-pad"><div className="m2-list"><button onClick={()=>open('atlas',2)}>Atlas<span>›</span></button><button onClick={()=>go(p.onSettings)}>{T('Instellingen','Settings')}<span>›</span></button><button onClick={()=>open('view')}>{T('3D-weergave','3D view')}<span>›</span></button><button onClick={()=>go(()=>void shareApp())}>{T('App delen','Share app')}<span>›</span></button><button onClick={()=>go(openFeedback)}>{T('Feedback sturen','Send feedback')}<span>›</span></button><button onClick={()=>go(openRate)}>{T('App beoordelen','Rate app')}<span>›</span></button><button onClick={()=>event('vesalio:extra')}>{T('Meten, tekenen en delen','Measure, draw and share')}<span>›</span></button>{offlineSupported()&&<button onClick={()=>go(()=>void showOfflineModal())}>{T('Offline modellen','Offline models')}<span>›</span></button>}<button onClick={()=>{setAutoQualityEnabled(!autoQualityEnabled());bump(n=>n+1);}}>{T('Automatische kwaliteit','Adaptive quality')}<small>{autoQualityEnabled()?T('Aan','On'):T('Uit','Off')}</small></button><button onClick={()=>{setLeftHand(v=>{try{localStorage.setItem('osteo.m2.leftHand',v?'0':'1');}catch{/* storage unavailable */}return !v;});}}>{T('Linkshandige bediening','Left-handed controls')}<small>{leftHand?T('Aan','On'):T('Uit','Off')}</small></button><button onClick={()=>go(()=>setFocusMode(true))}>{T('Focusmodus','Focus mode')}<span>›</span></button><button onClick={()=>go(p.onTour)}>{T('Rondleiding','Tutorial')}<span>›</span></button><button onClick={switchModel}>{T('Anatomisch model','Anatomical model')}<small>{model()}</small></button><button onClick={p.onLanguage}>{T('Taal','Language')}<small>{nl?'Nederlands':'English'}</small></button><button onClick={()=>{setHaptics(!hapticsOn());bump(n=>n+1);}}>{T('Trillen','Haptics')}<small>{hapticsOn()?T('Aan','On'):T('Uit','Off')}</small></button><button onClick={()=>go(p.onAbout)}>{T('Over en bronnen','About and credits')}<span>›</span></button>{document.querySelector('base[data-vesalio-app]')&&<button onClick={()=>{location.href=new URL(nl?'nl/':'./',document.baseURI).href;}}>{T('Startpagina','Homepage')}<span>›</span></button>}<label className="m2-preference">{T('Zoomgevoeligheid','Zoom sensitivity')}<input type="range" min={.5} max={2} step={.1} value={zoomSensitivity} onChange={e=>{const value=Number(e.target.value);setZoomSensitivity(value);try{localStorage.setItem('osteo.zoomSens',String(value));}catch{/* storage unavailable */}}}/></label><div className="m2-grid"><button onClick={()=>void undo()}>{T('Ongedaan maken','Undo')}</button><button onClick={()=>void redo()}>{T('Opnieuw','Redo')}</button></div><button onClick={()=>setMobile(false)}>{T('Vorige interface (hersteloptie)','Previous interface (fallback)')}</button></div></div>}
 </BottomSheet>}
 {lesson&&<Suspense fallback={<div className="m2-loading" role="status">{T('Module laden…','Loading module…')}</div>}>{lesson==='course'?<CourseTab lang={lang} boot={p.boot} engine={engine} onClose={close}/>:lesson==='ct'?<CtTab onClose={close}/>:lesson==='ear'?<EarTab onClose={close}/>:lesson==='mrcs'?<MrcsTab boot={p.boot} engine={engine} onClose={close}/>:<NerveMapTab boot={p.boot} engine={engine} onClose={close}/>}</Suspense>}
 <nav className="m2-tabs"  ref={nav} aria-label={T('Hoofdmenu','Main navigation')}>{tabs.map(([id,label,icon])=>{const active=id==='explore'?!sheet&&!lesson:id==='study'?!!lesson||sheet==='study'||sheet==='quiz':id==='more'&&sheet==='atlas'||sheet===id;return <button key={id} className={active?'active':''} aria-current={active?'page':undefined} onClick={()=>{if(mode!=='explore'){exitStudy();if(id==='explore'||id==='study')return;}if(id==='explore')close();else open(id,id==='labs'?2:1);}}><Icon name={icon} size={23}/><span>{label}</span></button>;})}</nav>
 </>;
}

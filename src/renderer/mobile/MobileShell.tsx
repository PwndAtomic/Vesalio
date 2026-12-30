// Mobile workspace: independent navigation, search and layer controls, backed by the shared anatomical viewer.
import { lazy,Suspense,useEffect,useMemo,useRef,useState,type ReactNode } from 'react';
import type { Bootstrap,LayerId,Settings,Structure } from '../../shared/types';
import { BODY_PARTS } from '../../shared/bodyParts';
import { t,type Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import type { ViewerState } from '../viewer/state';
import { tissueColor } from '../viewer/tissue';
import { Icon } from '../ui/States';
import { AnatomySubLayers } from '../ui/AnatomySubLayers';
import { MusclePeel } from '../ui/DissectionControls';
import { BottomSheet } from './BottomSheet';
import { buzz,hapticsOn,setHaptics } from './haptics';
import { setMobile } from './mobileFlag';
import { openStructureFlash } from '../lab/flashRequest';
import { MobileWorkbench,openMobileMove } from './MobileWorkbench';
import './mobile.css';
const AtlasHub=lazy(()=>import('../ui/AtlasHub').then(m=>({default:m.AtlasHub})));
export interface ShellProps {
  lang:Lang;boot:Bootstrap;vs:ViewerState;engine:ViewerEngine;mode:'explore'|'quiz'|'flash';
  selectionId:string|null;nameDisplay:Settings['nameDisplay'];
  layers:ReactNode;info:ReactNode;tools:ReactNode;modePanel:ReactNode;
  onSearch:()=>void;onQuiz:()=>void;onFlash:()=>void;onSettings:()=>void;onAbout:()=>void;onLanguage:()=>void;onTour:()=>void;
}
type Sheet='layers'|'study'|'atlas'|'more'|'info'|'quiz'|'search'|'view'|'list';
const views=[['ventral','Ventraal','Ventral'],['dorsal','Dorsaal','Dorsal'],['lateral-right','Rechts','Right'],['lateral-left','Links','Left'],['cranial','Craniaal','Cranial'],['caudal','Caudaal','Caudal']] as const;
const normal=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const model=()=>{try{return localStorage.getItem('osteo.modelSet')==='bodyparts3d'?'BodyParts3D':'Z-Anatomy';}catch{return 'Z-Anatomy';}};
const switchModel=()=>{try{localStorage.setItem('osteo.modelSet',model()==='Z-Anatomy'?'bodyparts3d':'z-anatomy');location.reload();}catch{/* storage unavailable */}};
const colors:Partial<Record<LayerId,string>>={skeleton:'#c8ba9d',joints:'#a9c4d8',ligaments:'#d9c995',muscles:'#b35b5d',vessels:'#d74449',nerves:'#e0bd48',organs:'#c97a70',skin:'#bd8d77',insertions:'#ee9159',bodyregions:'#78a3b8',reference:'#9d93ba'};

function MobileLayers({p,onList}:{p:ShellProps;onList:()=>void}){
 const {lang,boot,engine,vs}=p;const nl=lang==='nl';const [expanded,setExpanded]=useState<LayerId|null>(null);
 return <div className="m2-pad">
 <div className="m2-section-label">{nl?'Snelle weergaven':'Quick views'}</div>
 <div className="m2-grid">{([['skeleton','Skelet','Skeleton'],['muscles','Spieren','Muscles'],['neurovascular','Zenuwen en vaten','Nerves and vessels'],['full','Volledig','Full']] as const).map(([id,a,b])=><button key={id} onClick={()=>engine.applyPreset(id)}>{nl?a:b}</button>)}</div>
 <div className="m2-section-label">{nl?'Lichaamsdeel':'Body region'}</div>
 <select aria-label={nl?'Lichaamsdeel':'Body region'} value={vs.tools.bodyPart??''} onChange={e=>engine.setTools({bodyPart:e.target.value||null})}><option value="">{nl?'Hele lichaam':'Whole body'}</option>{BODY_PARTS.map(b=><option key={b.id} value={b.id}>{nl?b.dutch:b.english}</option>)}</select>
 <div className="m2-section-label">{nl?'Anatomische systemen':'Anatomical systems'}</div>
 {boot.layers.map(info=>{const st=vs.layers.find(l=>l.id===info.id);if(!st)return null;const open=expanded===info.id,disabled=info.status!=='ready';return <article className="m2-layer" key={info.id}>
 <div className="m2-layer-row"><button className="m2-eye" disabled={disabled} aria-pressed={st.visible} aria-label={(st.visible?(nl?'Verberg ':'Hide '):(nl?'Toon ':'Show '))+(nl?info.dutch:info.english)} onClick={()=>engine.setLayerVisible(info.id,!st.visible)}>{st.visible?'✓':'○'}</button>
 <button className="m2-layer-name" disabled={disabled} aria-expanded={open} onClick={()=>setExpanded(open?null:info.id)}><i style={{background:colors[info.id]??'#999'}}/><span><b>{nl?info.dutch:info.english}</b><small>{st.load==='loading'?(nl?'Laden…':'Loading…'):info.structures.length+' '+(nl?'structuren':'structures')}</small></span><span>{open?'−':'+'}</span></button></div>
 {open&&<div className="m2-layer-detail"><label>{nl?'Doorzichtigheid':'Opacity'} <span>{Math.round(st.opacity*100)}%</span><input type="range" min={0} max={1} step={.01} value={st.opacity} onChange={e=>engine.setLayerOpacity(info.id,Number(e.target.value))}/></label>
 <button className="m2-wide" onClick={()=>engine.soloLayer(info.id)}>{nl?'Alleen dit systeem':'Solo system'}</button>
 <AnatomySubLayers info={info} lang={lang} engine={engine} vs={vs}/>
 {info.id==='muscles'&&<MusclePeel lang={lang} boot={boot} vs={vs} engine={engine}/>}</div>}</article>;})}
 <button className="m2-wide" onClick={onList}>{nl?'Regio’s, favorieten en structuurlijst':'Regions, favourites and structure list'}</button>
 </div>;
}

export function MobileShell(p:ShellProps){
 const {lang,engine,mode,vs,selectionId}=p; const nl=lang==='nl',T=(a:string,b:string)=>nl?a:b;
 const [sheet,setSheet]=useState<Sheet|null>(null),[snap,setSnap]=useState(1),[height,setHeight]=useState(0),[query,setQuery]=useState(''),[filter,setFilter]=useState('all'),[error,setError]=useState(''),[pending,setPending]=useState<string|null>(null),[,bump]=useState(0);
 const [view,setView]=useState<string>('ventral');const top=useRef<HTMLElement>(null),nav=useRef<HTMLElement>(null),peek=useRef<HTMLElement>(null),input=useRef<HTMLInputElement>(null),token=useRef(0);
 const all=useMemo(()=>p.boot.layers.flatMap(l=>l.structures),[p.boot]);const byId=useMemo(()=>new Map(all.map(s=>[s.id,s])),[all]);const sel=selectionId?byId.get(selectionId):undefined;
 const name=(s:Structure)=>p.nameDisplay==='dutch'&&s.dutch!==s.latin?s.dutch:s.latin;
 const open=(id:Sheet,level=1)=>{buzz('tap');setError('');setSnap(level);setSheet(s=>s===id?null:id);};
 const close=()=>{token.current++;setPending(null);setSheet(null);};
 const exitStudy=()=>{if(mode!=='explore')(mode==='quiz'?p.onQuiz:p.onFlash)();};
 const go=(fn:()=>void)=>{close();fn();};
 const event=(id:string)=>go(()=>window.dispatchEvent(new Event(id)));
 const matches=useMemo(()=>{const q=normal(query);const words=q.split(/\s+/).filter(Boolean);if(!words.length)return [];return all.filter(s=>filter==='all'||s.layer===filter).map(s=>{const n=normal(s.latin),alias=normal([s.dutch,...s.dutchSynonyms].join(' ')),meta=normal(s.category+' '+s.side);const text=n+' '+alias+' '+meta;return {s,score:words.every(w=>text.includes(w))?(n===q?100:n.startsWith(q)?70:alias.startsWith(q)?60:n.includes(q)?50:30):0};}).filter(x=>x.score).sort((a,b)=>b.score-a.score||a.s.latin.localeCompare(b.s.latin)).slice(0,100).map(x=>x.s);},[all,query,filter]);
 const select=async(s:Structure)=>{const ticket=++token.current;setPending(s.id);setError('');try{engine.revealForSearch(s.id);engine.setLayerVisible(s.layer,true);const members=all.filter(x=>s.members?.includes(x.id));for(const l of new Set(members.map(x=>x.layer)))engine.setLayerVisible(l,true);await Promise.all([...new Set([s.layer,...members.map(x=>x.layer)])].map(l=>engine.ensureLayer(l)));if(ticket!==token.current)return;if(!engine.hasEntry(s.id)&&!s.members?.some(id=>engine.hasEntry(id))){setError(T('Geen 3D-model beschikbaar voor deze structuur.','No 3D mesh available for this structure.'));return;}setSheet(null);requestAnimationFrame(()=>{if(ticket===token.current){engine.revealForSearch(s.id);engine.focusDetail(s.id);}});}catch{if(ticket===token.current)setError(T('Model kon niet geladen worden.','Model could not be loaded.'));}finally{if(ticket===token.current)setPending(null);}};
 useEffect(()=>{document.documentElement.classList.add('m2','vesalio-mobile');return()=>{document.documentElement.classList.remove('m2','vesalio-mobile');};},[]);
 useEffect(()=>{if(mode!=='explore'){setSheet('quiz');setSnap(2);}else setSheet(s=>s==='quiz'?null:s);},[mode]);
 useEffect(()=>{if(!selectionId)setSheet(s=>s==='info'?null:s);},[selectionId]);
 useEffect(()=>{if(sheet==='search'){const id=requestAnimationFrame(()=>input.current?.focus());return()=>cancelAnimationFrame(id);}},[sheet]);
 useEffect(()=>{const esc=(e:KeyboardEvent)=>{if(e.key==='Escape'&&sheet){if(sheet==='quiz')exitStudy();else close();}};window.addEventListener('keydown',esc);return()=>window.removeEventListener('keydown',esc);},[sheet,mode]);
 useEffect(()=>{const update=()=>{const r=nav.current?.getBoundingClientRect();const panel=document.querySelector<HTMLElement>('.m2-sheet,.m2-peek,.vs-mw');const lower=panel?.getBoundingClientRect();const viewport=window.visualViewport?.height??window.innerHeight;engine.setViewInsets(top.current?.getBoundingClientRect().bottom??0,Math.min(viewport*.68,Math.max(0,viewport-(lower?.top??r?.top??viewport))));};const ro=new ResizeObserver(update);for(const el of [top.current,nav.current,peek.current,document.querySelector('.m2-sheet')])if(el)ro.observe(el);window.visualViewport?.addEventListener('resize',update);update();return()=>{ro.disconnect();window.visualViewport?.removeEventListener('resize',update);};},[engine,sheet,height,selectionId,mode]);
 const btn=(label:string,icon:string,fn:()=>void,disabled=false)=><button type="button" className="m2-action" onClick={fn} disabled={disabled}><Icon name={icon} size={19}/><span>{label}</span></button>;
 const title:Record<Sheet,string>={layers:T('Lagen','Layers'),study:T('Studeren','Study'),atlas:'Atlas',more:T('Meer','More'),info:sel?name(sel):'Info',quiz:mode==='quiz'?'Quiz':'Flashcards',search:T('Zoeken','Search'),view:T('Weergave','View'),list:T('Structuurlijst','Structure list')};
 const tabs=[['explore',T('Verken','Explore'),'box'],['layers',T('Lagen','Layers'),'layers'],['study',T('Studeren','Study'),'presentation'],['atlas','Atlas','sidebar'],['more',T('Meer','More'),'gear']] as const;
 return <>
 <header className="m2-top" ref={top}>
 <button className="m2-btn" aria-label={t(lang,'back')} disabled={!vs.canBack} onClick={()=>engine.goBack()}>‹</button>
 <button className="m2-search-trigger" onClick={()=>open('search',2)}><Icon name="search" size={19}/><span>{T('Zoek anatomie','Search anatomy')}</span></button>
 <MobileWorkbench lang={lang} boot={p.boot} vs={vs} engine={engine} selectionId={selectionId} tools={p.tools} onOpen={close} onQuiz={p.onQuiz} onFlash={p.onFlash} onLearn={()=>open('study',2)}/>
 </header>
 {mode==='explore'&&!sheet&&<div className="m2-viewbar"><button onClick={()=>open('view')}>{T('Weergave','View')}</button><button onClick={()=>engine.backToBody()}>{T('Hele lichaam','Whole body')}</button>{(vs.hiddenCount>0||vs.isolated||vs.tools.bodyPart||!!vs.tools.anatomyGroupsOff?.length)&&<button onClick={()=>{engine.showAll();engine.setTools({bodyPart:null});}}>{T('Alles tonen','Show all')}</button>}</div>}
 {sel&&!sheet&&mode==='explore'&&<section ref={peek} className="m2-peek" aria-label={name(sel)}>
 <div className="m2-peek-main"><button className="m2-selection" onClick={()=>open('info',1)}><i style={{background:'#'+(tissueColor(sel.layer,sel)??0xc97a70).toString(16).padStart(6,'0')}}/><span><strong>{name(sel)}</strong><small>{sel.dutch!==sel.latin?sel.dutch:sel.category}</small></span><span>›</span></button><button className="m2-x" onClick={()=>engine.deselect()} aria-label={T('Selectie sluiten','Clear selection')}>×</button></div>
 <div className="m2-actions">{btn(T('Focus','Focus'),'box',()=>engine.focusDetail(sel.id))}{btn(T('Apart','Isolate'),'layers',()=>engine.openApart(sel.id))}{btn(T('Verplaats','Move'),'command',openMobileMove)}{btn(T('Kaarten','Cards'),'check',()=>openStructureFlash(sel.id))}{btn(T('Verberg','Hide'),'close',()=>engine.hideStructure(sel.id))}{btn('Info','info',()=>open('info'))}</div></section>}
 {sheet&&<BottomSheet key={sheet} title={title[sheet]} language={lang} snap={snap} onSnap={setSnap} onHeight={setHeight} onClose={sheet==='quiz'?exitStudy:close}>
 {sheet==='layers'&&<MobileLayers p={p} onList={()=>open('list',2)}/>}
 {sheet==='list'&&<div className="m2-embedded">{p.layers}</div>}
 {sheet==='info'&&<div className="m2-embedded">{p.info}</div>}
 {sheet==='quiz'&&<div className="m2-embedded">{p.modePanel}</div>}
 {sheet==='search'&&<div className="m2-pad"><div className="m2-search-row"><input ref={input} type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={T('Latijnse, Nederlandse of Engelse naam','Latin, Dutch or English name')} aria-label={T('Zoek structuur','Find structure')}/></div><select value={filter} onChange={e=>setFilter(e.target.value)} aria-label={T('Systeem','System')}><option value="all">{T('Alle systemen','All systems')}</option>{p.boot.layers.map(l=><option key={l.id} value={l.id}>{nl?l.dutch:l.english}</option>)}</select>
 <p className="m2-status" role="status">{pending?T('Model laden…','Loading model…'):error|| (query.trim()?matches.length+' '+T('resultaten (max. 100)','results (up to 100)'):T('Typ een anatomische naam.','Enter an anatomical name.'))}</p>
 <div className="m2-results">{matches.map(s=><button disabled={pending!==null} key={s.id} onClick={()=>void select(s)}><i style={{background:colors[s.layer]??'#999'}}/><span><b>{s.latin} {s.side!=='midline'?' · '+t(lang,s.side):''}</b><small>{s.dutch!==s.latin?s.dutch:s.category}</small></span><span>›</span></button>)}</div><button className="m2-wide" onClick={()=>go(p.onSearch)}>{T('Uitgebreid zoeken en opdrachten','Advanced search and commands')}</button></div>}
 {sheet==='study'&&<div className="m2-pad"><div className="m2-section-label">{T('Oefenen','Practice')}</div><div className="m2-grid">{btn('Quiz','presentation',()=>go(p.onQuiz))}{btn('Flashcards','check',()=>go(p.onFlash))}{btn('Study+','star',()=>event('vesalio:study'))}{btn(T('Begrippenbank','Reference library'),'info',()=>event('vesalio:reference'))}{btn(T('Praktijk en andere studietools','Practice and study tools'),'layers',()=>event('vesalio:study'))}{btn(T('Kaarten van selectie','Selection cards'),'check',()=>sel&&go(()=>openStructureFlash(sel.id)),!sel)}</div><button className="m2-wide" onClick={()=>open('view')}>{T('Kies lichaamsdeel en richting','Choose region and direction')}</button></div>}
 {sheet==='atlas'&&<div className="m2-embedded m2-atlas"><Suspense fallback={<p>{T('Atlas laden…','Loading atlas…')}</p>}><AtlasHub lang={lang} boot={p.boot} engine={engine} onClose={close} onShow3D={id=>{const s=byId.get(id);if(s)void select(s);}}/></Suspense></div>}
 {sheet==='view'&&<div className="m2-pad"><div className="m2-section-label">{T('Lichaamsdeel','Body part')}</div><div className="m2-grid"><button aria-pressed={!vs.tools.bodyPart} onClick={()=>engine.setTools({bodyPart:null})}>{T('Alles','All')}</button>{BODY_PARTS.map(b=><button key={b.id} aria-pressed={vs.tools.bodyPart===b.id} onClick={()=>engine.setTools({bodyPart:b.id})}>{nl?b.dutch:b.english}</button>)}</div><div className="m2-section-label">{T('Richting','Direction')}</div><div className="m2-grid">{views.map(([id,a,b])=><button key={id} aria-pressed={view===id} onClick={()=>{setView(id);engine.studyView(id);}}>{T(a,b)}</button>)}</div><div className="m2-section-label">{T('Model','Model')}</div><div className="m2-grid"><button aria-pressed={vs.tools.labels} onClick={()=>engine.setTools({labels:!vs.tools.labels})}>{T('Namen','Labels')}</button><button aria-pressed={vs.tools.autoZoom} onClick={()=>engine.setTools({autoZoom:!vs.tools.autoZoom})}>Autozoom</button><button aria-pressed={vs.tools.xray} onClick={()=>engine.setTools({xray:!vs.tools.xray})}>{T('Röntgen','X-ray')}</button><button onClick={()=>{close();if(sel)engine.focusDetail(sel.id);else engine.backToBody();}}>{T('Centreer','Center')}</button></div></div>}
 {sheet==='more'&&<div className="m2-pad"><div className="m2-list"><button onClick={()=>go(p.onSettings)}>{T('Instellingen','Settings')}<span>›</span></button><button onClick={()=>event('vesalio:extra')}>{T('Meten, tekenen en delen','Measure, draw and share')}<span>›</span></button><button onClick={()=>go(p.onTour)}>{T('Rondleiding','Tutorial')}<span>›</span></button><button onClick={switchModel}>{T('Anatomisch model','Anatomical model')}<small>{model()}</small></button><button onClick={p.onLanguage}>{T('Taal','Language')}<small>{nl?'Nederlands':'English'}</small></button><button onClick={()=>{setHaptics(!hapticsOn());bump(n=>n+1);}}>{T('Trillen','Haptics')}<small>{hapticsOn()?T('Aan','On'):T('Uit','Off')}</small></button><button onClick={()=>go(p.onAbout)}>{T('Over en bronnen','About and credits')}<span>›</span></button>{document.querySelector('base[data-vesalio-app]')&&<button onClick={()=>{location.href=new URL(nl?'nl/':'./',document.baseURI).href;}}>{T('Startpagina','Homepage')}<span>›</span></button>}<button onClick={()=>setMobile(false)}>{T('Vorige interface (hersteloptie)','Previous interface (fallback)')}</button></div></div>}
 </BottomSheet>}
 <nav className="m2-tabs" ref={nav} aria-label={T('Hoofdmenu','Main navigation')}>{tabs.map(([id,label,icon])=>{const active=id==='explore'?!sheet:id==='study'?sheet==='study'||sheet==='quiz':sheet===id;return <button key={id} className={active?'active':''} aria-current={active?'page':undefined} onClick={()=>{if(mode!=='explore'){exitStudy();if(id==='explore'||id==='study')return;}if(id==='explore')close();else open(id,id==='atlas'?2:1);}}><Icon name={icon} size={23}/><span>{label}</span></button>;})}</nav>
 </>;
}

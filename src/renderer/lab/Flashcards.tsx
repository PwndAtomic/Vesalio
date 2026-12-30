// Structure decks: one identification card per structure, plus independent factual cards.
import { useCallback,useEffect,useMemo,useRef,useState } from 'react';
import type { Bootstrap,Structure } from '../../shared/types';
import type { QuizData } from '../../shared/quizModel';
import { anatomyGroup, anatomyGroups } from '../../shared/anatomyGroups';
import { t,type Lang } from '../i18n';
import { mulberry32 } from '../quiz/generate';
import { play } from '../sound';
import type { ViewerEngine } from '../viewer/engine';
import { EmptyState,Icon } from '../ui/States';
import { GRADES,pickSession,review,summary,type Grade } from './srs';
import { loadWikidata,loadNerves,refLabel,type WdPack,type NervePack } from '../wikidata';
import { factFor } from '../data/learningFacts';
import { clearStructureFlash,readStructureFlash } from './flashRequest';
import './structureCards.css';
interface Props { lang:Lang;boot:Bootstrap;engine:ViewerEngine;quiz:QuizData;updateQuiz:(fn:(d:QuizData)=>QuizData,immediate:boolean)=>void;onExit:()=>void }
type Kind='name'|'region'|'origin'|'insertion'|'action'|'nerve'|'blood'|'course'|'branches'|'innervates'|'function';
interface Card { id:string;s:Structure;kind:Kind;answer:string;source?:{name:string;url:string} }
const words:Record<Kind,[string,string]>={name:['Identificatie','Identification'],region:['Regio','Region'],origin:['Origo','Origin'],insertion:['Insertio','Insertion'],action:['Werking','Action'],nerve:['Innervatie','Innervation'],blood:['Bloedvoorziening','Blood supply'],course:['Verloop','Course'],branches:['Vertakkingen','Branches'],innervates:['Innerveert','Innervates'],function:['Functie','Function']};
const label=(lang:Lang,k:Kind)=>words[k][lang==='nl'?0:1];
const clean=(s:string|null|undefined)=>(s??'').trim();
const joined=(x:{q:string;la:string;en:string}[])=>[...new Set(x.map(refLabel))].join('; ');
function makeCards(boot:Bootstrap,lang:Lang,wd:WdPack|null,nerves:NervePack|null):Card[]{
 const result:Card[]=[];
 for(const layer of boot.layers)for(const s of layer.structures){
  if(!s.latin)continue;
  const seen=new Set<Kind>();
  const add=(kind:Kind,answer:string|null|undefined,source?:Card['source'])=>{
   if(!clean(answer)||seen.has(kind))return;
   seen.add(kind);const id=kind==='name'?s.id:'fc.'+kind+'.'+s.id;
   result.push({id,s,kind,answer:clean(answer),source});
  };
  add('name',s.latin);
  const r=boot.regions.find(x=>x.id===s.region);
  add('region',r?(lang==='nl'?r.dutch:r.english):s.category);
  add('origin',s.attachments?.origin);add('insertion',s.attachments?.insertion);add('action',s.attachments?.action);add('nerve',s.innervation);add('blood',s.bloodSupply);add('course',s.course);
  const w=wd?.entries[s.id];
  if(w){const source={name:'Wikidata · CC0',url:'https://www.wikidata.org/wiki/'+w.wikidata};add('origin',joined(w.origin),source);add('insertion',joined(w.insertion),source);add('action',joined(w.action),source);add('nerve',joined(w.innervatedBy),source);add('blood',joined(w.arterialSupply),source);}
  const n=nerves?.entries[s.id];
  if(n){const source={name:'Wikidata · CC0',url:'https://www.wikidata.org/wiki/'+n.wikidata};add('branches',joined(n.branches),source);add('innervates',joined(n.innervates),source);}
  const f=factFor(s);if(f)add('function',f.answer[lang],{name:'NCI SEER · '+f.title,url:f.url});
 }
 return result;
}
export function Flashcards({lang,boot,engine,quiz,updateQuiz,onExit}:Props){
 const nl=lang==='nl',T=(a:string,b:string)=>nl?a:b;
 const [target,setTarget]=useState<string|null>(()=>readStructureFlash());
 const [layer,setLayer]=useState('all'),[region,setRegion]=useState('all'),[kind,setKind]=useState('all'),[search,setSearch]=useState(''),[group,setGroup]=useState('all'),[length,setLength]=useState(20),[side,setSide]=useState('all');
 const [wd,setWd]=useState<WdPack|null>(null),[nerves,setNerves]=useState<NervePack|null>(null),[dataReady,setDataReady]=useState(false);
 const [queue,setQueue]=useState<Card[]>([]),[started,setStarted]=useState(false),[shown,setShown]=useState(false),[done,setDone]=useState(0),[visual,setVisual]=useState<'loading'|'ready'|'text'>('text');
 const [angle,setAngle]=useState(0),[context,setContext]=useState(true),[picture,setPicture]=useState<{key:string;url:string|null}|null>(null),[skipped,setSkipped]=useState(0);
 const locked=useRef(false);
 const swipe=useRef<{x:number;y:number}|null>(null);
 const requeued=useRef(new Set<string>());
 useEffect(()=>{clearStructureFlash();let alive=true;void Promise.all([loadWikidata().catch(()=>null),loadNerves().catch(()=>null)]).then(([w,n])=>{if(alive){setWd(w);setNerves(n);setDataReady(true);}});return()=>{alive=false;};},[]);
 const cards=useMemo(()=>makeCards(boot,lang,wd,nerves),[boot,lang,wd,nerves]);
 const structures=useMemo(()=>boot.layers.flatMap(l=>l.structures),[boot]);
 const pool=useMemo(()=>cards.filter(c=>(!target||c.s.id===target)&&(layer==='all'||c.s.layer===layer)&&(region==='all'||c.s.region===region)&&(side==='all'||c.s.side===side)&&(kind==='all'||c.kind===kind)&&(group==='all'||anatomyGroup(c.s)===group)&&(!search||[c.s.latin,c.s.dutch,...c.s.dutchSynonyms].some(x=>x.toLowerCase().includes(search.toLowerCase().trim())))),[cards,target,layer,region,kind,search,group,side]);
 const sum=summary(quiz.srs,pool.map(c=>c.id),Date.now());
 const current=started?queue[0]:undefined;
 const initialName=target?structures.find(s=>s.id===target)?.latin:undefined;
 useEffect(()=>{
  if(!current)return;
  let alive=true;setShown(false);setVisual('loading');setPicture(null);setAngle(0);locked.current=false;
  const l=boot.layers.find(l=>l.id===current.s.layer);
  if(l?.status!=='ready'){setVisual('text');return;}
  const memberLayers=boot.layers.filter(x=>x.status==='ready'&&x.structures.some(s=>current.s.members?.includes(s.id)));
  const needed=[...new Set([l.id,...memberLayers.map(x=>x.id)])];
  for(const id of needed)engine.setLayerVisible(id,true);
  void Promise.all(needed.map(id=>engine.ensureLayer(id))).then(()=>{
   if(!alive)return;
   if(engine.hasEntry(current.s.id)||current.s.members?.some(id=>engine.hasEntry(id))){engine.quizShow({highlight:current.s.id});setVisual('ready');}
   else setVisual('text');
  }).catch(()=>{if(alive)setVisual('text');});
  return()=>{alive=false;};
 },[current,engine,boot,done,skipped]);
 const pictureKey=current?current.id+':'+angle+':'+context:'';
 useEffect(()=>{
   if(!current||visual!=='ready')return;
   const frame=requestAnimationFrame(()=>{try{setPicture({key:pictureKey,url:engine.renderStudyCard(current.s.id,angle,context)});}catch{setPicture({key:pictureKey,url:null});}});
   return()=>cancelAnimationFrame(frame);
 },[current,engine,visual,angle,context,pictureKey,done,skipped]);
 const start=(all:boolean)=>{
  if(!pool.length)return;
  const random=mulberry32(Date.now()>>>0);const free=pool.map(c=>c.id);if(!target)for(let i=free.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[free[i],free[j]]=[free[j],free[i]];}
  const ids=all?free.slice(0,target?pool.length:length):pickSession(quiz.srs,pool.map(c=>c.id),Date.now(),{newLimit:Math.min(10,length),maxTotal:length},mulberry32(Date.now()>>>0));
  const map=new Map(pool.map(c=>[c.id,c]));
  requeued.current.clear();locked.current=false;setDone(0);setSkipped(0);setQueue(ids.flatMap(id=>{const c=map.get(id);return c?[c]:[];}));setStarted(true);setShown(false);
 };
 const grade=useCallback((g:Grade)=>{
  if(!current||!shown||locked.current)return;
  locked.current=true;
  const now=Date.now();
  updateQuiz(d=>({...d,srs:{...d.srs,[current.id]:review(d.srs[current.id],g,now)}}),false);
  play(g==='again'?'bad':'good');
  if(visual==='ready')engine.quizFeedback(current.s.id,g==='again'?'bad':'good');
  setDone(n=>n+1);setShown(false);
  setQueue(q=>{const rest=q.slice(1);if(g==='again'&&!requeued.current.has(current.id)){requeued.current.add(current.id);rest.push(current);}return rest;});
 },[current,shown,engine,updateQuiz,visual]);
 const alt=current?[current.s.dutch,...current.s.dutchSynonyms].find(x=>x&&x.toLowerCase()!==current.s.latin.toLowerCase()):undefined;
 const cannotIdentify=!!current&&current.kind==='name'&&visual==='text'&&!alt;
 const skip=()=>{if(!current||locked.current)return;locked.current=true;setSkipped(n=>n+1);setShown(false);setQueue(q=>q.slice(1));};
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(!current||e.repeat||e.ctrlKey||e.metaKey||e.altKey||((e.target as HTMLElement|null)?.closest('input,textarea,select,button,a,[contenteditable=true]')))return;
   if(!shown&&(e.key===' '||e.key==='Enter')&&!(current.kind==='name'&&(visual==='loading'||cannotIdentify))){e.preventDefault();setShown(true);}
   else if(shown&&/^[1-4]$/.test(e.key)){e.preventDefault();grade(GRADES[Number(e.key)-1]);}
  };window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
 },[current,shown,grade,visual,cannotIdentify]);
 return <div className="quiz-panel vs-structure-cards">
  <div className="quiz-top"><h3 className="panel-title">{t(lang,'flashTitle')}</h3><button className="chip" onClick={onExit}><Icon name="close" size={14}/> {t(lang,'flashBack')}</button></div>
  <div className="quiz-body">
  {!started&&<div className="quiz-setup vs-card-setup">
   {initialName&&<div className="vs-card-target"><b>{initialName}</b><button className="chip" onClick={()=>setTarget(null)}>{T('Alle structuren','All structures')}</button></div>}
   {!target&&<>
    <label>{T('Zoek structuur','Find structure')}<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder={T('Latijnse of andere naam','Latin or other name')}/></label>
    {!!search.trim()&&<div className="vs-card-matches">{structures.filter(s=>[s.latin,s.dutch,...s.dutchSynonyms].some(x=>x.toLowerCase().includes(search.trim().toLowerCase()))).slice(0,12).map(s=><button className="chip" key={s.id} onClick={()=>{setTarget(s.id);setSearch('');setLayer('all');setRegion('all');setKind('all');setGroup('all');setSide('all');}}>{s.latin} {s.side==='midline'?'':s.side}</button>)}</div>}
    <div className="vs-card-grid">
    <label>{T('Laag','Layer')}<select value={layer} onChange={e=>{setLayer(e.target.value);setRegion('all');setGroup('all');}}><option value="all">{T('Alles','All')}</option>{boot.layers.map(l=><option key={l.id} value={l.id}>{nl?l.dutch:l.english}</option>)}</select></label>
    <label>{T('Regio','Region')}<select value={region} onChange={e=>setRegion(e.target.value)}><option value="all">{T('Alles','All')}</option>{boot.regions.filter(r=>structures.some(s=>s.region===r.id&&(layer==='all'||s.layer===layer))).map(r=><option key={r.id} value={r.id}>{nl?r.dutch:r.english}</option>)}</select></label>
    </div></>}
    <label>{T('Anatomische groep','Anatomical group')}<select value={group} onChange={e=>setGroup(e.target.value)}><option value="all">{T('Alles','All')}</option>{anatomyGroups.filter(g=>structures.some(s=>(layer==='all'||s.layer===layer)&&anatomyGroup(s)===g.id)).map(g=><option key={g.id} value={g.id}>{g[lang]}</option>)}</select></label>
    {!target&&<label>{T('Zijde','Side')}<select value={side} onChange={e=>setSide(e.target.value)}><option value="all">{T('Alles','All')}</option>{(['dexter','sinister','midline'] as const).map(s=><option key={s} value={s}>{t(lang,s)}</option>)}</select></label>}
    <div className="vs-card-grid"><label>{T('Kaarttype','Card type')}<select value={kind} onChange={e=>setKind(e.target.value)}><option value="all">{T('Alles','All')}</option>{(Object.keys(words) as Kind[]).map(k=><option key={k} value={k}>{label(lang,k)}</option>)}</select></label>{!target&&<label>{T('Aantal','Session size')}<select value={length} onChange={e=>setLength(Number(e.target.value))}>{[10,20,30,50].map(n=><option key={n}>{n}</option>)}</select></label>}</div>
    <div className="stat-cards"><div className="stat-card"><small>{t(lang,'flashDue')}</small><b>{sum.due}</b></div><div className="stat-card"><small>{t(lang,'flashNew')}</small><b>{sum.fresh}</b></div><div className="stat-card"><small>{t(lang,'flashLearnedWord')}</small><b>{sum.learned}</b></div></div>
    <p className="muted small" role="status">{pool.length} {T('kaarten','cards')}{!dataReady?' · '+T('Extra gegevens laden…','Loading extra data…'):''}</p>
    <button className="primary start-btn" disabled={!dataReady||sum.due+sum.fresh===0} onClick={()=>start(false)}>{t(lang,'flashStart')}</button>
    <button className="chip" disabled={!dataReady||!pool.length} onClick={()=>start(true)}>{target?T('Oefen alle kaarten van dit onderdeel','Practise every card for this structure'):T('Vrij oefenen (ook geplande kaarten)','Free practice (including scheduled cards)')}</button>
  </div>}
  {current&&<div className="quiz-run"><p className="vs-card-gesture-hint">{shown?T('Veeg links: opnieuw · rechts: goed','Swipe left: again · right: got it'):T('Veeg om het antwoord te tonen','Swipe to reveal the answer')}</p><div className="quiz-head"><span>{done+skipped+1} / {done+skipped+queue.length}</span><button className="chip" onClick={()=>{setStarted(false);setQueue([]);}}>{T('Deck kiezen','Choose deck')}</button></div>
   <progress className="vs-card-progress" value={done+skipped} max={done+skipped+queue.length} aria-label={T('Voortgang','Progress')}/>
   <div className="question-card" onTouchStart={e=>{if(e.touches.length===1&&!((e.target as HTMLElement).closest('button,input,select,a')))swipe.current={x:e.touches[0].clientX,y:e.touches[0].clientY};else swipe.current=null;}} onTouchCancel={()=>{swipe.current=null;}} onTouchEnd={e=>{const start=swipe.current;swipe.current=null;const touch=e.changedTouches[0];if(!start||!touch)return;const dx=touch.clientX-start.x,dy=touch.clientY-start.y;if(Math.abs(dx)<65||Math.abs(dx)<Math.abs(dy)*1.5)return;if(!shown&&!(current.kind==='name'&&(visual==='loading'||cannotIdentify))){setShown(true);play('select');}else if(shown)grade(dx>0?'good':'again');}}>
    <h3>{current.kind==='name'?T('Wat is de Latijnse naam?','What is the Latin name?'):label(lang,current.kind)}</h3>
    {current.kind!=='name'&&<div className="prompt-name" lang="la">{current.s.latin} {current.s.side==='midline'?'':t(lang,current.s.side)}</div>}
    {visual==='ready'&&<><div className="vs-card-illustration">
     {picture?.key===pictureKey&&picture.url?<img src={picture.url} alt={T('Anatomische structuur rood gemarkeerd','Anatomical structure highlighted in red')}/>:<p role="status">{picture?.key===pictureKey?T('Bekijk de structuur in de 3D-atlas.','View the structure in the 3D atlas.'):T('Afbeelding maken…','Rendering illustration…')}</p>}
    </div><div className="vs-card-view-controls" role="group" aria-label={T('Aanzicht','View')}>
     <button className="chip" onClick={()=>setAngle(a=>(a+270)%360)} aria-label={T('Draai links','Rotate left')}>↶ 90°</button>
     <button className="chip" aria-pressed={context} onClick={()=>setContext(c=>!c)}>{T('Context','Context')}</button>
     <button className="chip" onClick={()=>setAngle(a=>(a+90)%360)} aria-label={T('Draai rechts','Rotate right')}>90° ↷</button>
     <button className="chip vs-card-center" onClick={()=>engine.quizShow({highlight:current.s.id})}>{T('Centreer in 3D','Center in 3D')}</button>
    </div></>}
    {visual==='loading'&&<p role="status">{T('3D-model laden…','Loading 3D model…')}</p>}
    {visual==='text'&&current.kind==='name'&&<p>{alt??T('Geen bijbehorend 3D-model of alternatieve naam beschikbaar. Sla deze kaart over.','No matching model or alternative name available. Skip this card.')}</p>}
    {!shown?<button className="primary" disabled={current.kind==='name'&&(visual==='loading'||cannotIdentify)} onClick={()=>{setShown(true);play('select');}}>{t(lang,'flashShow')}</button>:<>
     <div className="vs-card-answer" aria-live="polite"><small>{T('Antwoord','Answer')}</small>{current.answer}</div>
     {current.kind==='name'&&<div className="sub">{[current.s.dutch,...current.s.dutchSynonyms].filter(x=>x&&x!==current.s.latin).slice(0,4).join(' · ')}</div>}
     {current.source&&<p className="muted small"><a href={current.source.url} target="_blank" rel="noopener noreferrer">{current.source.name}</a> · {T('Niet anatomisch beoordeeld','Not anatomically reviewed')}</p>}
     <div className="btn-row grades">{GRADES.map((g,k)=>{const next=review(quiz.srs[current.id],g,Date.now());return <button key={g} className={'chip grade-'+g} onClick={()=>grade(g)}>{T(g==='again'?'Opnieuw':g==='hard'?'Bijna':g==='good'?'Goed':'Makkelijk',g==='again'?'Again':g==='hard'?'Almost':g==='good'?'Got it':'Easy')}<small>{g==='again'?'10 min':next.interval+' d'}</small><kbd>{k+1}</kbd></button>;})}</div>
    </>}
    <button className="chip vs-card-skip" onClick={skip}>{T('Overslaan','Skip')}</button>
   </div></div>}
  {started&&!current&&<EmptyState icon="check" title={t(lang,'flashDone')} text={done+T(" beoordeeld · "," reviewed · ")+skipped+T(" overgeslagen"," skipped")}><button className="primary" onClick={()=>setStarted(false)}>{t(lang,'doneWord')}</button></EmptyState>}
  </div></div>;
}

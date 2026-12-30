// Structure decks: one identification card per structure, plus independent factual cards.
import { useCallback,useEffect,useMemo,useRef,useState } from 'react';
import type { Bootstrap,Structure } from '../../shared/types';
import type { QuizData } from '../../shared/quizModel';
import { t,type Key,type Lang } from '../i18n';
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
const CARD_GROUPS:Record<string,[string,string,RegExp]>={arteries:['Arteriën','Arteries',/\b(arteria|arteriae|artery|arteries)\b/i],veins:['Venen','Veins',/\b(vena|venae|vein|veins)\b/i],plexuses:['Zenuwplexussen','Nerve plexuses',/\bplexus\b/i],tendons:['Pezen','Tendons',/\b(tendo|tendines|tendon)\b/i],fascia:['Fascia','Fascia',/\bfascia\b/i],cartilage:['Kraakbeen','Cartilage',/\b(cartilago|cartilagines|cartilage)\b/i],lymph:['Lymfatische structuren','Lymphatic structures',/lymph|lymf/i]};
const GRADE_KEY:Record<Grade,Key>={again:'gradeAgain',hard:'gradeHard',good:'gradeGood',easy:'gradeEasy'};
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
 const [layer,setLayer]=useState('all'),[region,setRegion]=useState('all'),[kind,setKind]=useState('all'),[search,setSearch]=useState(''),[group,setGroup]=useState('all'),[length,setLength]=useState(20);
 const [wd,setWd]=useState<WdPack|null>(null),[nerves,setNerves]=useState<NervePack|null>(null),[dataReady,setDataReady]=useState(false);
 const [queue,setQueue]=useState<Card[]>([]),[started,setStarted]=useState(false),[shown,setShown]=useState(false),[done,setDone]=useState(0),[visual,setVisual]=useState<'loading'|'ready'|'text'>('text');
 const requeued=useRef(new Set<string>());
 useEffect(()=>{clearStructureFlash();let alive=true;void Promise.all([loadWikidata().catch(()=>null),loadNerves().catch(()=>null)]).then(([w,n])=>{if(alive){setWd(w);setNerves(n);setDataReady(true);}});return()=>{alive=false;};},[]);
 const cards=useMemo(()=>makeCards(boot,lang,wd,nerves),[boot,lang,wd,nerves]);
 const structures=useMemo(()=>boot.layers.flatMap(l=>l.structures),[boot]);
 const pool=useMemo(()=>cards.filter(c=>(!target||c.s.id===target)&&(layer==='all'||c.s.layer===layer)&&(region==='all'||c.s.region===region)&&(kind==='all'||c.kind===kind)&&(group==='all'||CARD_GROUPS[group]?.[2].test(c.s.latin+' '+c.s.dutch))&&(!search||[c.s.latin,c.s.dutch,...c.s.dutchSynonyms].some(x=>x.toLowerCase().includes(search.toLowerCase().trim())))),[cards,target,layer,region,kind,search,group]);
 const sum=summary(quiz.srs,pool.map(c=>c.id),Date.now());
 const current=started?queue[0]:undefined;
 const initialName=target?structures.find(s=>s.id===target)?.latin:undefined;
 useEffect(()=>{
  if(!current)return;
  let alive=true;setShown(false);setVisual('loading');
  const l=boot.layers.find(l=>l.id===current.s.layer);
  if(l?.status!=='ready'){setVisual('text');return;}
  engine.setLayerVisible(l.id,true);
  void engine.ensureLayer(l.id).then(()=>{
   if(!alive)return;
   if(engine.availableIds().has(current.s.id)){engine.quizShow({highlight:current.s.id});setVisual('ready');}
   else setVisual('text');
  }).catch(()=>{if(alive)setVisual('text');});
  return()=>{alive=false;};
 },[current,engine,boot]);
 const start=(all:boolean)=>{
  if(!pool.length)return;
  const ids=all?pool.map(c=>c.id).slice(0,target?pool.length:length):pickSession(quiz.srs,pool.map(c=>c.id),Date.now(),{newLimit:Math.min(10,length),maxTotal:length},mulberry32(Date.now()>>>0));
  const map=new Map(pool.map(c=>[c.id,c]));
  requeued.current.clear();setDone(0);setQueue(ids.flatMap(id=>{const c=map.get(id);return c?[c]:[];}));setStarted(true);setShown(false);
 };
 const grade=useCallback((g:Grade)=>{
  if(!current||!shown)return;
  const now=Date.now();
  updateQuiz(d=>({...d,srs:{...d.srs,[current.id]:review(d.srs[current.id],g,now)}}),false);
  play(g==='again'?'bad':'good');
  if(visual==='ready')engine.quizFeedback(current.s.id,g==='again'?'bad':'good');
  setDone(n=>n+1);setShown(false);
  setQueue(q=>{const rest=q.slice(1);if(g==='again'&&!requeued.current.has(current.id)){requeued.current.add(current.id);rest.push(current);}return rest;});
 },[current,shown,engine,updateQuiz,visual]);
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(!current||e.repeat||e.ctrlKey||e.metaKey||e.altKey||((e.target as HTMLElement|null)?.closest('input,textarea,select,button,a,[contenteditable=true]')))return;
   if(!shown&&(e.key===' '||e.key==='Enter')){e.preventDefault();setShown(true);}
   else if(shown&&/^[1-4]$/.test(e.key)){e.preventDefault();grade(GRADES[Number(e.key)-1]);}
  };window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
 },[current,shown,grade]);
 const alt=current?[current.s.dutch,...current.s.dutchSynonyms].find(x=>x&&x.toLowerCase()!==current.s.latin.toLowerCase()):undefined;
 const noModelRegion=!!current&&current.kind==='name'&&visual==='text'&&!alt;
 const fallbackRegion=current?boot.regions.find(r=>r.id===current.s.region):undefined;
 return <div className="quiz-panel vs-structure-cards">
  <div className="quiz-top"><h3 className="panel-title">{t(lang,'flashTitle')}</h3><button className="chip" onClick={onExit}><Icon name="close" size={14}/> {t(lang,'flashBack')}</button></div>
  <div className="quiz-body">
  {!started&&<div className="quiz-setup vs-card-setup">
   {initialName&&<div className="vs-card-target"><b>{initialName}</b><button className="chip" onClick={()=>setTarget(null)}>{T('Alle structuren','All structures')}</button></div>}
   {!target&&<>
    <label>{T('Zoek structuur','Find structure')}<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder={T('Latijnse of andere naam','Latin or other name')}/></label>
    {!!search.trim()&&<div className="vs-card-matches">{structures.filter(s=>[s.latin,s.dutch,...s.dutchSynonyms].some(x=>x.toLowerCase().includes(search.trim().toLowerCase()))).slice(0,12).map(s=><button className="chip" key={s.id} onClick={()=>{setTarget(s.id);setSearch('');setLayer('all');setRegion('all');setKind('all');setGroup('all');}}>{s.latin} {s.side==='midline'?'':s.side}</button>)}</div>}
    <div className="vs-card-grid">
    <label>{T('Laag','Layer')}<select value={layer} onChange={e=>{setLayer(e.target.value);setRegion('all');}}><option value="all">{T('Alles','All')}</option>{boot.layers.map(l=><option key={l.id} value={l.id}>{nl?l.dutch:l.english}</option>)}</select></label>
    <label>{T('Regio','Region')}<select value={region} onChange={e=>setRegion(e.target.value)}><option value="all">{T('Alles','All')}</option>{boot.regions.filter(r=>structures.some(s=>s.region===r.id&&(layer==='all'||s.layer===layer))).map(r=><option key={r.id} value={r.id}>{nl?r.dutch:r.english}</option>)}</select></label>
    </div></>}
    <label>{T('Anatomische groep','Anatomical group')}<select value={group} onChange={e=>setGroup(e.target.value)}><option value="all">{T('Alles','All')}</option>{Object.entries(CARD_GROUPS).map(([id,g])=><option key={id} value={id}>{g[nl?0:1]}</option>)}</select></label>
    <div className="vs-card-grid"><label>{T('Kaarttype','Card type')}<select value={kind} onChange={e=>setKind(e.target.value)}><option value="all">{T('Alles','All')}</option>{(Object.keys(words) as Kind[]).map(k=><option key={k} value={k}>{label(lang,k)}</option>)}</select></label>{!target&&<label>{T('Aantal','Session size')}<select value={length} onChange={e=>setLength(Number(e.target.value))}>{[10,20,30,50].map(n=><option key={n}>{n}</option>)}</select></label>}</div>
    <div className="stat-cards"><div className="stat-card"><small>{t(lang,'flashDue')}</small><b>{sum.due}</b></div><div className="stat-card"><small>{t(lang,'flashNew')}</small><b>{sum.fresh}</b></div><div className="stat-card"><small>{t(lang,'flashLearnedWord')}</small><b>{sum.learned}</b></div></div>
    <p className="muted small" role="status">{pool.length} {T('kaarten','cards')}{!dataReady?' · '+T('Extra gegevens laden…','Loading extra data…'):''}</p>
    <button className="primary start-btn" disabled={!dataReady||sum.due+sum.fresh===0} onClick={()=>start(false)}>{t(lang,'flashStart')}</button>
    <button className="chip" disabled={!dataReady||!pool.length} onClick={()=>start(true)}>{target?T('Oefen alle kaarten van dit onderdeel','Practise every card for this structure'):T('Vrij oefenen (ook geplande kaarten)','Free practice (including scheduled cards)')}</button>
  </div>}
  {current&&<div className="quiz-run"><div className="quiz-head"><span>{done+1} / {done+queue.length}</span><button className="chip" onClick={()=>{setStarted(false);setQueue([]);}}>{T('Deck kiezen','Choose deck')}</button></div>
   <div className="question-card">
    <h3>{current.kind==='name'?(noModelRegion?T('In welke regio ligt dit onderdeel?','Which region contains this structure?'):T('Wat is de Latijnse naam?','What is the Latin name?')):label(lang,current.kind)}</h3>
    {current.kind!=='name'||noModelRegion?<div className="prompt-name" lang="la">{current.s.latin} {current.s.side==='midline'?'':t(lang,current.s.side)}</div>:visual==='text'?<p>{alt}</p>:<p className="muted">{visual==='loading'?T('3D-model laden…','Loading 3D model…'):T('Bekijk de gemarkeerde structuur.','Look at the highlighted structure.')}</p>}
    {!shown?<button className="primary" disabled={visual==='loading'&&current.kind==='name'} onClick={()=>{setShown(true);play('select');}}>{t(lang,'flashShow')}</button>:<>
     <div className="vs-card-answer">{noModelRegion?(fallbackRegion?(nl?fallbackRegion.dutch:fallbackRegion.english):current.s.category):current.answer}</div>
     {current.kind==='name'&&!noModelRegion&&<div className="sub">{[current.s.dutch,...current.s.dutchSynonyms].filter(x=>x&&x!==current.s.latin).slice(0,4).join(' · ')}</div>}
     {current.source&&<p className="muted small"><a href={current.source.url} target="_blank" rel="noopener noreferrer">{current.source.name}</a> · {T('Niet anatomisch beoordeeld','Not anatomically reviewed')}</p>}
     <div className="btn-row grades">{GRADES.map((g,k)=>{const next=review(quiz.srs[current.id],g,Date.now());return <button key={g} className={'chip grade-'+g} onClick={()=>grade(g)}><kbd>{k+1}</kbd> {t(lang,GRADE_KEY[g])}<small>{g==='again'?'10 min':next.interval+' d'}</small></button>;})}</div>
    </>}
   </div></div>}
  {started&&!current&&<EmptyState icon="check" title={t(lang,'flashDone')} text={String(done)}><button className="primary" onClick={()=>setStarted(false)}>{t(lang,'doneWord')}</button></EmptyState>}
  </div></div>;
}

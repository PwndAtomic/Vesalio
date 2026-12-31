import SketchImage from './SketchImage';
import {useEffect,useMemo,useState} from 'react';
import {defaultSession,sanitizeSession,type Session} from '../../shared/sessionModel';
import type {Bootstrap,Structure} from '../../shared/types';
import type {ViewerEngine} from '../viewer/engine';
import {BODY_PARTS} from '../../shared/bodyParts';
import {normalize} from '../search/searchIndex';

type Props={boot:Bootstrap;lang:string;engine:ViewerEngine;workspace:boolean;onClose:()=>void;onShow3D:(id:string)=>void};
type View={name:string;session:Session};
function readViews(key:string):View[]{
  try {
    const saved=JSON.parse(localStorage.getItem(key)||'[]');
    return saved.flatMap((v:View)=>{const session=sanitizeSession(v.session);return session&&typeof v.name==='string'?[{name:v.name,session}]:[];});
  }catch{return [];}
}
function Workspace({engine,lang,boot,onClose}:Props){
  const T=(a:string,b:string)=>lang==='nl'?a:b;
  const key='vesalio.views.1.'+boot.layers.map(l=>l.modelFolder).join('.');
  const [views,setViews]=useState<View[]>(()=>readViews(key));
  const [name,setName]=useState(''),[msg,setMsg]=useState(''),[qr,setQr]=useState('');
  const [snapshot]=useState(()=>engine.exportSession());
  const id=snapshot.focus.kind==='structure'?snapshot.focus.id:null;
  const selected=boot.layers.flatMap(l=>l.structures).find(s=>s.id===id);
  const link='https://pwndatomic.github.io/Vesalio-Old/app/?structure='+encodeURIComponent(id||'')+'&q='+encodeURIComponent(selected?.latin||'');
  function save(list:View[]){
    try{localStorage.setItem(key,JSON.stringify(list));setViews(list);setName('');setMsg(T('Lijst opgeslagen.','List saved.'));}
    catch{setMsg(T('Opslaan mislukt.','Unable to save.'));}
  }
  async function restore(view:View){
    try{
      engine.showAll();

      await engine.applySession(view.session);
      if(boot.layers.some(l=>view.session.layers[l.id]?.visible&&engine.layerFailed(l.id)))throw Error();
      onClose();
    }catch{setMsg(T('Niet alle lagen konden laden.','Some layers could not load.'));}
  }
  return <section className="lab-card vs-room">
    <h2>{T('Mijn 3D-weergaven','My 3D views')}</h2>
    <p>{T('Bewaar camera, lagen en selectie op dit toestel.','Save camera, layers and selection on this device.')}</p>
    <form onSubmit={ev=>{ev.preventDefault();if(name.trim())save([{name:name.trim(),session:{...defaultSession(),...snapshot}},...views]);}}>
      <label>{T('Naam','Name')}<input maxLength={70} value={name} onChange={ev=>setName(ev.target.value)}/></label>
      <button disabled={!name.trim()}>{T('Bewaar weergave','Save view')}</button>
    </form>
    {views.map((v,i)=><div className="vs-room-row" key={i}><button onClick={()=>void restore(v)}>{v.name}</button><button aria-label={T('Verwijder ','Remove ')+v.name} onClick={()=>{if(confirm(T('Weergave verwijderen?','Delete view?')))save(views.filter((_,j)=>j!==i));}}>×</button></div>)}
    {selected?<><h3>{selected.latin}</h3>
      <p>{T('De link deelt alleen deze structuur.','The link shares only this structure.')}</p>
      <div className="vs-room-row"><button onClick={()=>void navigator.clipboard?.writeText(link).then(()=>setMsg(T('Gekopieerd','Copied'))).catch(()=>setMsg(link))}>{T('Kopieer link','Copy link')}</button>
      <button onClick={async()=>{try{const make=(await import('qrcode-generator')).default;const code=make(0,'M');code.addData(link);code.make();setQr(code.createDataURL(5,20));}catch{setMsg(link);}}}>QR</button></div>
      {qr&&<a href={qr} download="vesalio.gif"><img src={qr} alt={'QR · '+selected.latin}/></a>}
      <a href={link}>{link}</a></>:<p>{T('Selecteer eerst een structuur om een QR-code te maken.','Select a structure first to create a QR code.')}</p>}
    <output role="status">{msg}</output>
  </section>;
}
export default function PracticeRoom(p:Props){
  return p.workspace?<Workspace {...p}/>:<Stations {...p}/>;
}
function Stations({boot,lang,engine,onShow3D}:Props){
  const nl=lang==='nl',T=(a:string,b:string)=>nl?a:b;
  const [part,setPart]=useState(''),[layer,setLayer]=useState('skeleton'),[exam,setExam]=useState(false);
  const [cards,setCards]=useState<Structure[]>([]),[answers,setAnswers]=useState<string[]>([]),[answer,setAnswer]=useState('');
  const [detail,setDetail]=useState(384);
  const [angle,setAngle]=useState(0),[img,setImg]=useState(''),[error,setError]=useState(false),[shown,setShown]=useState(false);
  const pool=useMemo(()=>boot.layers.find(l=>l.id===layer)?.structures.filter(s=>!s.members?.length&&(!part||s.bodyPart===part))??[],[boot,layer,part]);
  const card=cards[answers.length];
  const right=(s:Structure,a:string)=>!!normalize(a)&&[s.latin,s.dutch,...s.dutchSynonyms].some(x=>normalize(x)===normalize(a));
  useEffect(()=>{
    if(!card)return;
    let active=true;
    setError(false);setImg('');
    void engine.ensureLayer(card.layer).then(()=>{
      if(!active)return;
      const image=engine.renderStudyCard(card.id,angle,true,detail);
      if(!image)throw Error();
      setImg(image);
    }).catch(()=>{if(active)setError(true);});
    return ()=>{active=false;};
  },[card,angle,engine,detail]);
  function start(items:Structure[]){
    const copy=[...items];
    for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[copy[i],copy[j]]=[copy[j]!,copy[i]!];}
    setAnswers([]);setCards(copy.slice(0,10));setAnswer('');setShown(false);setAngle(0);setImg('');
  }
  function next(){setAnswers(v=>[...v,answer]);setAnswer('');setShown(false);setAngle(0);setImg('');}
  const missed=cards.filter((s,i)=>!right(s,answers[i]||''));
  return <section className="lab-card vs-room">
    {!cards.length?<><h2>{T('Herken de structuur','Identify the structure')}</h2>
      <p>{T('Leerdoel: benoem de gemarkeerde structuur in wisselende aanzichten. Maximaal tien stations.','Name the highlighted structure from different angles. Up to ten stations.')}</p>
      <label>{T('Beeldkwaliteit','Image quality')}<select value={detail} onChange={ev=>setDetail(Number(ev.target.value))}><option value={256}>{T('Licht','Light')} · 256 px</option><option value={384}>384 px</option><option value={640}>{T('Detail','Detail')} · 640 px</option></select></label>
      <label>{T('Systeem','System')}<select value={layer} onChange={e=>setLayer(e.target.value)}>{boot.layers.filter(l=>l.status==='ready').map(l=><option key={l.id} value={l.id}>{nl?l.dutch:l.english}</option>)}</select></label>
      <label>{T('Regio','Region')}<select value={part} onChange={e=>setPart(e.target.value)}><option value="">{T('Alles','All')}</option>{BODY_PARTS.map(b=><option key={b.id} value={b.id}>{nl?b.dutch:b.english}</option>)}</select></label>
      <div className="vs-room-row">{[false,true].map(flag=><button key={String(flag)} disabled={!pool.length} onClick={()=>{setExam(flag);start(pool);}}>{flag?T('Praktijktoets','Practical exam'):T('Beeldkaarten','Image cards')}</button>)}</div>
      <small>{pool.length} {T('structuren','structures')}</small></>:card?<>
      <h2 aria-live="polite">Station {answers.length+1} / {cards.length}</h2>
      {error?<><p role="alert">{T('Geen beeld. Dit station telt niet mee.','No image. This station will not count.')}</p><button onClick={()=>setCards(v=>v.filter(c=>c.id!==card.id))}>{T('Overslaan','Skip')}</button></>:img?<><SketchImage key={card.id+angle} image={img} nl={nl} index={answers.length+1}/>
      <button onClick={()=>setAngle(a=>(a+90)%360)}>{T('Draai 90°','Rotate 90°')}</button>
      <form onSubmit={ev=>{ev.preventDefault();if(exam||shown)next();else setShown(true);}}>
        <input aria-label={T('Antwoord','Answer')} placeholder={T('Latijnse of Nederlandse naam','Latin or Dutch name')} value={answer} readOnly={shown} autoComplete="off" onChange={ev=>setAnswer(ev.target.value)}/>
        {shown&&<p role="status">{card.latin} · {card.dutch}</p>}
        <button>{exam||shown?T('Volgende','Next'):T('Toon antwoord','Show answer')}</button>
      </form></>:<p role="status">{T('Beeld laden…','Loading image…')}</p>}
      <button onClick={()=>setCards([])}>{T('Stoppen','End round')}</button>
    </>:<><h2>{T('Resultaat','Result')} {cards.length-missed.length}/{cards.length}</h2>
      {cards.map((s,i)=><div key={s.id}><strong>{i+1}. {right(s,answers[i]!)?'✓':'×'} {s.latin}</strong><p>{answers[i]||'—'}</p><button onClick={()=>onShow3D(s.id)}>{T('Bekijk in 3D','View in 3D')}</button></div>)}
      {!!missed.length&&<button onClick={()=>start(missed)}>{T('Herhaal fouten','Retry misses')}</button>}<button onClick={()=>setCards([])}>{T('Nieuwe ronde','New round')}</button></>}
  </section>;
}

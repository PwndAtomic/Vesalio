import { useEffect,useMemo,useRef,useState } from 'react';
import type { Bootstrap,Structure } from '../../shared/types';
import type { Lang } from '../i18n';
import { factFor, NCI_CREDIT,normTerm } from '../data/learningFacts';
import { loadOntology,matchOntology,termUrl,UBERON_LICENSE,UBERON_SOURCE,type OntologyIndex,type OntologyTerm } from '../data/ontology';
import { useDialog } from './useDialog';
import './anatomyReference.css';
const T=(lang:Lang,nl:string,en:string)=>lang==='nl'?nl:en;
export const openReference=()=>window.dispatchEvent(new Event('vesalio:reference'));
function useOntology(){
 const [index,setIndex]=useState<OntologyIndex|null>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{let alive=true;void loadOntology().then(v=>{if(alive)setIndex(v);}).catch(()=>{if(alive)setFailed(true);});return()=>{alive=false;};},[]);
 return {index,failed};
}
function TermDetails({term,lang}:{term:OntologyTerm;lang:Lang}){
 return <div className="vs-ref-details">
  <strong lang="en">{term.name}</strong>
  {term.definition&&<p lang="en">{term.definition}</p>}
  {term.synonyms.length>0&&<p><b>{T(lang,'Synoniemen','Synonyms')}: </b>{term.synonyms.join(' · ')}</p>}
  {term.parents.length>0&&<p><b>{T(lang,'Is een type van','Is a type of')}: </b>{term.parents.map((p,i)=><span key={p.id}>{i?' · ':''}<a href={termUrl(p.id)} target="_blank" rel="noopener noreferrer">{p.name}</a></span>)}</p>}
  {term.fma.length>0&&<p>FMA: {term.fma.join(', ')}</p>}
  <p className="muted small"><a href={termUrl(term.id)} target="_blank" rel="noopener noreferrer">{term.id}</a> · <a href={UBERON_LICENSE} target="_blank" rel="noopener noreferrer">CC BY 3.0</a> · Uberon 2026-11-05{term.provenance?' · '+term.provenance:''}</p>
 </div>;
}
export function ReferenceBlock({s,lang}:{s:Structure;lang:Lang}){
 const {index}=useOntology();
 const fact=factFor(s), term=index?matchOntology(s,index):undefined;
 return <section className="vs-ref-block">
  {fact&&<details className="info-more"><summary>{T(lang,'Functie in het kort','Function in brief')}</summary><p>{fact.answer[lang]}</p><p className="muted small"><a href={fact.url} target="_blank" rel="noopener noreferrer">NCI SEER: {fact.title}</a> · {T(lang,'Eigen samenvatting','Adapted summary')}</p><small className="muted">{NCI_CREDIT}</small></details>}
  {term&&<details className="info-more"><summary>{T(lang,'Terminologie en classificatie','Terminology and classification')} · Uberon</summary><TermDetails term={term} lang={lang}/><p className="muted small">{T(lang,'Automatische exacte naamkoppeling; niet anatomisch gecontroleerd. Uberon omvat meerdere diersoorten.','Automatic exact-name match, not anatomically reviewed. Uberon covers multiple species.')}</p></details>}
  <button type="button" className="chip vs-ref-open" onClick={openReference}>{T(lang,'Meer anatomische begrippen','More anatomy terms')}</button>
 </section>;
}
export default function AnatomyReference({boot,lang,onClose,onPick}:{boot:Bootstrap;lang:Lang;onClose:()=>void;onPick:(id:string)=>void}){
 const ref=useRef<HTMLDivElement>(null);useDialog(ref,onClose);
 const {index,failed}=useOntology(),[q,setQ]=useState(''),[onlyText,setOnlyText]=useState(false),[limit,setLimit]=useState(40),[selected,setSelected]=useState<string|null>(null);
 const matches=useMemo(()=>{
  const map=new Map<string,Structure[]>();
  if(!index)return map;
  for(const l of boot.layers)for(const s of l.structures){const t=matchOntology(s,index);if(t){const a=map.get(t.id)??[];a.push(s);map.set(t.id,a);}}
  return map;
 },[boot,index]);
 const filtered=useMemo(()=>{
  const n=normTerm(q);
  return (index?.terms??[]).filter(t=>(!onlyText||!matches.has(t.id))&&(!n||[t.name,t.id,...t.synonyms,...t.fma].some(x=>normTerm(x).includes(n))));
 },[index,q,onlyText,matches]);
 const choose=(id:string)=>{onClose();onPick(id);};
 return <div className="modal-backdrop" onMouseDown={onClose}><div ref={ref} className="modal glass wide vs-reference" role="dialog" aria-modal="true" aria-labelledby="vs-ref-title" onMouseDown={e=>e.stopPropagation()}>
 <header className="vs-ref-head"><h3 id="vs-ref-title">{T(lang,'Anatomische begrippenbank','Anatomy reference library')}</h3><button className="chip" onClick={onClose}>{T(lang,'Sluiten','Close')}</button></header>
 <p className="muted small">{T(lang,'Aanvullende Engelse termen uit Uberon. Alleen exact gekoppelde structuren kunnen in het huidige 3D-model worden geopend.','Additional English terms from Uberon. Only exactly matched structures can be opened in the current 3D model.')}</p>
 <label className="vs-ref-search">{T(lang,'Zoeken op naam, synoniem of ID','Search by name, synonym or ID')}<input type="search" value={q} onChange={e=>{setQ(e.target.value);setLimit(40);}} placeholder="e.g. humerus, UBERON:0000970"/></label>
 <label className="vs-ref-check"><input type="checkbox" checked={onlyText} onChange={e=>{setOnlyText(e.target.checked);setLimit(40);}}/>{T(lang,'Alleen begrippen zonder modelkoppeling','Only terms without a model match')}</label>
 <p className="muted small" role="status">{failed?T(lang,'Bron kon niet worden geladen.','Source could not be loaded.'):!index?T(lang,'Laden…','Loading…'):filtered.length+' '+T(lang,'begrippen','terms')}</p>
 <div className="vs-ref-results">{filtered.slice(0,limit).map(term=>{const links=matches.get(term.id)??[];return <article key={term.id} className="vs-ref-row">
 <button className="vs-ref-rowbtn" aria-expanded={selected===term.id} onClick={()=>setSelected(v=>v===term.id?null:term.id)}><span>{term.name}<small>{term.id} · {links.length?T(lang,'Modelkoppeling','Model match'):T(lang,'Naslag zonder modelkoppeling','Reference only')}</small></span><span aria-hidden="true">{selected===term.id?'−':'+'}</span></button>
 {selected===term.id&&<><TermDetails term={term} lang={lang}/>{links.slice(0,8).map(s=><button key={s.id} className="chip" onClick={()=>choose(s.id)}>{T(lang,'Open 3D','Open 3D')} · {s.latin} {s.side==='midline'?'':s.side}</button>)}</>}
 </article>;})}{filtered.length>limit&&<button className="chip" onClick={()=>setLimit(n=>n+40)}>{T(lang,'Meer resultaten','More results')}</button>}</div>
 <footer className="muted small"><a href={UBERON_SOURCE} target="_blank" rel="noopener noreferrer">Uberon contributors</a> · <a href={UBERON_LICENSE} target="_blank" rel="noopener noreferrer">CC BY 3.0</a> · {T(lang,'Mensgerelateerde subset; automatische koppelingen zijn niet beoordeeld door een anatoom.','Human-linked subset; automatic matches have not been reviewed by an anatomist.')}</footer>
 </div></div>;
}

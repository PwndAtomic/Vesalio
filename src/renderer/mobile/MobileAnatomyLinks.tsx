import { useMemo } from 'react';
import type { Bootstrap,Structure } from '../../shared/types';
import type { Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import { PathExplorer } from '../ui/PathExplorer';

const norm=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
export function MobileAnatomyLinks({lang,boot,selected,engine,onSelect}:{lang:Lang;boot:Bootstrap;selected:Structure;engine:ViewerEngine;onSelect:(s:Structure)=>void}){
 const nl=lang==='nl',T=(a:string,b:string)=>nl?a:b;
 const related=useMemo(()=>{
  const all=boot.layers.flatMap(l=>l.structures);
  const fields:[string,string|null|undefined][]=[
   [T('Origo','Origin'),selected.attachments?.origin],[T('Insertio','Insertion'),selected.attachments?.insertion],
   [T('Functie','Action'),selected.attachments?.action],[T('Innervatie','Innervation'),selected.innervation],
   [T('Bloedvoorziening','Blood supply'),selected.bloodSupply],[T('Verloop','Course'),selected.course],
   [T('Gewrichtsverbindingen','Articulations'),selected.articulations.join('; ')]
  ];
  return fields.filter((f):f is [string,string]=>!!f[1]?.trim()).map(([label,value])=>{
   const terms=new Set(value.split(/[;,\n]/).map(norm).filter(Boolean));
   const matches=all.filter(s=>s.id!==selected.id&&(selected.side==='midline'||s.side===selected.side||s.side==='midline')&&[s.id,s.latin,s.dutch,...s.dutchSynonyms].some(x=>terms.has(norm(x)))).slice(0,12);
   return {label,value,matches};
  });
 },[boot,selected,lang]);
 return <div className="m2-pad m2-relations"><h3>{selected.latin}</h3>{related.length?related.map(r=><section key={r.label}><h4>{r.label}</h4><p>{r.value}</p>{r.matches.map(s=><button key={s.id} className="m2-wide" onClick={()=>onSelect(s)}>{s.latin} ›</button>)}</section>):<p>{T('Geen gekoppelde gegevens beschikbaar voor deze structuur.','No linked information is available for this structure.')}</p>}
 {(selected.layer==='nerves'||selected.layer==='vessels')&&<PathExplorer lang={lang} boot={boot} selected={selected} engine={engine}/>}
 <small>{T('Relaties uit de bestaande anatomische dataset. Alleen exacte naam- of ID-koppelingen openen een 3D-structuur.','Relationships from the existing anatomical dataset. Only exact name or ID matches open a 3D structure.')}</small></div>;
}

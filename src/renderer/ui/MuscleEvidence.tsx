import {useEffect,useState} from 'react';
import {recordedAnatomy,termKey,type RecordNote} from '../data/recordedAnatomy';

const fields:Record<string,[string,string]> = {
  origin_on:['Origo','Origin'], insertion_on:['Insertio','Insertion'],
  supplied_by:['Bloedtoevoer','Blood supply'],innervated_by:['Innervatie','Innervation']
};
export function MuscleEvidence({latin,nl}:{latin:string;nl:boolean}){
  const [open,setOpen]=useState(false);
  const [notes,setNotes]=useState<RecordNote[]>();
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    if(!open || notes) return;
    let active=true;
    setFailed(false);
    void recordedAnatomy().then(data=>{if(active)setNotes(data.notes);},()=>{if(active)setFailed(true);});
    return ()=>{active=false;};
  },[open,notes]);
  const matches=notes?.filter(n=>n.type==='muscle' && n.latinName && termKey(n.latinName)===termKey(latin));
  const links=matches?.length===1?matches[0]?.facts?.flatMap(f=>{
    const target=notes?.find(n=>n.id===f.target);
    return target && fields[f.relation] ? [{f,target,label:fields[f.relation]![nl?0:1]}] : [];
  }):[];
  return <details onToggle={ev=>setOpen(ev.currentTarget.open)}>
    <summary style={{paddingBlock:12,cursor:'pointer'}}>{nl?'Aanhechtingen en verzorging · MRCS':'Attachments and supply · MRCS'}</summary>
    {failed?<p role="alert">{nl?'Sluit en open opnieuw om te herladen.':'Close and reopen to retry.'}</p>:!notes?<p role="status">…</p>:!links?.length?<p>{nl?'Geen eenduidige koppeling.':'No unambiguous match.'}</p>:<>
      <small>{nl?'Live Anatomy Atlas / MRCS · conceptgegevens op naam gekoppeld. Niet klinisch geverifieerd.':'Live Anatomy Atlas / MRCS · draft name matches, not clinically verified.'}</small>
      <dl>{links.map(({f,target,label},i)=><div key={i}><dt>{label}</dt><dd style={{marginInlineStart:0,overflowWrap:'anywhere'}}>{target.latinName||target.name} {f.roots?.join(', ')}<br/><small>{f.source||'Live Anatomy Atlas / MRCS'}</small></dd></div>)}</dl>
    </>}
  </details>;
}

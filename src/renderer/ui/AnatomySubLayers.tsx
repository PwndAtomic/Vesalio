import { useMemo } from 'react';
import { anatomyGroup, anatomyGroups } from '../../shared/anatomyGroups';
import type { LayerInfo } from '../../shared/types';
import type { Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import type { ViewerState } from '../viewer/state';
import './anatomySubLayers.css';
export function AnatomySubLayers({info,lang,engine,vs}:{info:LayerInfo;lang:Lang;engine:ViewerEngine;vs:ViewerState}) {
  const groups=useMemo(()=>{
    const counts=new Map<string,number>();
    for(const s of info.structures){if(s.members?.length)continue;const g=anatomyGroup(s);if(g)counts.set(g,(counts.get(g)??0)+1);}
    return anatomyGroups.filter(g=>g.layers.includes(info.id)&&counts.has(g.id)).map(g=>({...g,count:counts.get(g.id)!}));
  },[info]);
  if(!groups.length||groups.every(g=>g.id==='other'))return null;
  const off=vs.tools.anatomyGroupsOff??[];
  const key=(id:string)=>info.id+':'+id;
  const visible=vs.layers.some(l=>l.id===info.id&&l.visible);
  const showAll=()=>{engine.setTools({anatomyGroupsOff:off.filter(g=>!g.startsWith(info.id+':'))});engine.setLayerVisible(info.id,true);};
  return <section className="vs-sublayers" aria-label={lang==='nl'?'Anatomische sublagen':'Anatomical sublayers'}>
    <header><b>{lang==='nl'?'Sublagen':'Sublayers'}</b><button type="button" className="chip" onClick={showAll}>{lang==='nl'?'Alles tonen':'Show all'}</button></header>
    {groups.map(g=>{const on=!off.includes(key(g.id));return <div className="vs-sublayer-row" key={g.id}><button key={g.id} type="button" className="vs-sublayer" aria-pressed={on&&visible} onClick={()=>{engine.setTools({anatomyGroupsOff:!on||!visible?off.filter(x=>x!==key(g.id)):[...off,key(g.id)]});if(!visible)engine.setLayerVisible(info.id,true);}}><span aria-hidden="true">{on&&visible?'✓':'○'}</span><span>{g[lang]}</span><small>{g.count}</small></button><button type="button" className="chip" aria-label={(lang==='nl'?'Alleen tonen: ':'Show only: ')+g[lang]} onClick={()=>{engine.setTools({anatomyGroupsOff:[...off.filter(x=>!x.startsWith(info.id+':')),...groups.filter(x=>x.id!==g.id).map(x=>key(x.id))]});engine.setLayerVisible(info.id,true);}}>{lang==='nl'?'Solo':'Solo'}</button></div>})}
    <small>{lang==='nl'?'Indeling op basis van beschikbare namen, niet medisch geverifieerd.':'Grouped using available terminology, not medically verified.'}</small>
  </section>;
}

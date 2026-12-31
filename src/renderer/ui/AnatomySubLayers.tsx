import { useMemo, useState } from 'react';
import { anatomyGroup, anatomyGroups } from '../../shared/anatomyGroups';
import type { LayerInfo } from '../../shared/types';
import type { Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import type { ViewerState } from '../viewer/state';
import { KitIcon } from './kit/Icon';
import './anatomySubLayers.css';

export function AnatomySubLayers({info,lang,engine,vs}:{info:LayerInfo;lang:Lang;engine:ViewerEngine;vs:ViewerState}) {
  const [query, setQuery] = useState('');
  const nl = lang === 'nl';
  const groups = useMemo(() => {
    const counts = new Map<string,number>();
    for (const s of info.structures) { if (s.members?.length) continue; const g = anatomyGroup(s); if (g) counts.set(g,(counts.get(g)??0)+1); }
    return anatomyGroups.filter(g => g.layers.includes(info.id) && counts.has(g.id)).map(g => ({...g,count:counts.get(g.id)!}));
  }, [info]);
  if (!groups.length || groups.every(g => g.id === 'other')) return null;
  const off = vs.tools.anatomyGroupsOff ?? [];
  const vesselSet = (arterial:boolean) => {
    const family=arterial?['arteries','pulmonary-arteries','coronary-arteries']:['veins','pulmonary-veins','portal-veins','coronary-veins','venous-sinuses'];
    const hide=groups.filter(g=>!family.some(id=>g.id===id||g.id.startsWith(id+'-'))).map(g=>info.id+':'+g.id);
    engine.setTools({anatomyGroupsOff:[...off.filter(id=>!id.startsWith(info.id+':')),...hide]});
    engine.setLayerVisible(info.id,true);
  };
  const key = (id: string) => info.id+':'+id;
  const visible = vs.layers.some(l => l.id === info.id && l.visible);
  const enabled = visible ? groups.filter(g => !off.includes(key(g.id))).length : 0;
  const showAll = () => { engine.setTools({anatomyGroupsOff:off.filter(g => !g.startsWith(info.id+':'))}); engine.setLayerVisible(info.id,true); };
  const clean = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const shown = groups.filter(g => clean(g.nl+' '+g.en).includes(clean(query.trim())));
  return <section className="vs-sublayers" aria-label={nl?'Anatomische sublagen':'Anatomical sublayers'}>
    <header><div className="vs-sublayers-heading"><b>{nl?'Sublagen':'Sublayers'}</b><small>{enabled} / {groups.length}</small></div><button type="button" className="vs-sublayers-all" onClick={showAll}>{nl?'Alles tonen':'Show all'}</button></header>
    {info.id==='vessels'&&<div className="dissect-buttons">{[true,false].map(a=><button type="button" className="chip" key={String(a)} onClick={()=>vesselSet(a)}>{a?(nl?'Alleen arteriën':'Arteries only'):(nl?'Alleen venen':'Veins only')}</button>)}</div>}
    {groups.length >= 7 && <input className="vs-sublayer-search" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={nl?'Zoek sublagen…':'Find sublayers…'} aria-label={nl?'Zoek sublagen':'Find sublayers'}/>}
    <div className="vs-sublayer-list">
      {shown.map(g => {
        const on = !off.includes(key(g.id));
        const active = on && visible;
        const solo = active && enabled === 1;
        const soloLabel = (nl?'Alleen tonen: ':'Show only: ')+g[lang];
        return <div className="vs-sublayer-row" key={g.id}>
          <button type="button" className="vs-sublayer" aria-pressed={active} title={g[lang]} onClick={() => {engine.setTools({anatomyGroupsOff:!on||!visible?off.filter(x=>x!==key(g.id)):[...off,key(g.id)]});if(!visible)engine.setLayerVisible(info.id,true);}}>
            <KitIcon name={active?'eye':'eyeOff'} size={17}/><span className="vs-sublayer-name">{g[lang]}</span><small>{g.count}</small>
          </button>
          <button type="button" className="vs-sublayer-solo" aria-pressed={solo} aria-label={soloLabel} title={soloLabel} onClick={() => {if(solo){showAll();return;}engine.setTools({anatomyGroupsOff:[...off.filter(x=>!x.startsWith(info.id+':')),...groups.filter(x=>x.id!==g.id).map(x=>key(x.id))]});engine.setLayerVisible(info.id,true);}}><KitIcon name="scan" size={17}/></button>
        </div>;
      })}
      {!shown.length && <small>{nl?'Geen sublagen gevonden.':'No sublayers found.'}</small>}
    </div>
    <small className="vs-sublayers-note">{nl?'Indeling op basis van beschikbare namen, niet medisch geverifieerd.':'Grouped using available terminology, not medically verified.'}</small>
  </section>;
}

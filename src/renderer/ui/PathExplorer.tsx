import { useEffect, useMemo, useRef, useState } from 'react';
import type { Bootstrap, Structure } from '../../shared/types';
import type { ViewerEngine } from '../viewer/engine';
import {recordedAnatomy,termKey as key,type RecordNote as Note} from '../data/recordedAnatomy';
import type { Lang } from '../i18n';
import './dissection.css';


interface NerveNode { directNerveRecordIds?: string[]; downstreamNerveIds?: string[] }
interface Edge { from: string; to: string; relation: 'continuation_of' | 'drains_to' | 'downstream' }
interface Pack { notes: Note[]; edges: Edge[] }
let packPromise: Promise<Pack> | null = null;
const fetchJson = async <T,>(url: string): Promise<T> => { const r = await fetch(url); if (!r.ok) throw new Error('Unavailable'); return r.json() as Promise<T>; };
function loadPack(): Promise<Pack> {
  if (packPromise) return packPromise;
  packPromise = Promise.all([recordedAnatomy(), fetchJson<{ nodes: NerveNode[] }>('data-mrcs/nervemaps.json').catch(() => ({ nodes: [] }))]).then(([data, maps]) => {
    const notes = data.notes.filter(n => ['nerve', 'artery', 'vein'].includes(n.type));
    const valid = new Set(notes.map(n => n.id));
    const edges: Edge[] = [];
    for (const n of notes) for (const f of n.facts ?? []) {
      if (n.id.endsWith('-coronary-artery') && f.target==='aortic-arch') continue;
      if (valid.has(f.target) && (f.relation === 'continuation_of' || f.relation === 'drains_to')) edges.push({ from: n.id, to: f.target, relation: f.relation });
    }
    for (const n of maps.nodes) {
      // A map can represent a plexus or group. Do not invent a direct parent if more than one candidate.
      const direct = n.directNerveRecordIds ?? [];
      if (direct.length !== 1 || !valid.has(direct[0])) continue;
      for (const to of n.downstreamNerveIds ?? []) if (to !== direct[0] && valid.has(to)) edges.push({ from: direct[0], to, relation: 'downstream' });
    }
    return { notes, edges: [...new Map(edges.map(e => [e.from + '|' + e.to + '|' + e.relation, e])).values()] };
  }).catch(err => { packPromise = null; throw err; });
  return packPromise;
}



export function PathExplorer({ lang, boot, selected, engine }: { lang: Lang; boot: Bootstrap; selected: Structure; engine: ViewerEngine }) {
  const nl = lang === 'nl';
  const [pack, setPack] = useState<Pack | null>(null);
  const [error, setError] = useState(false);
  const [path, setPath] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const request = useRef(0);
  const active = useRef(false);
  useEffect(() => { let alive = true; void loadPack().then(p => { if (alive) setPack(p); }).catch(() => { if (alive) setError(true); }); return () => { alive = false; }; }, []);
  useEffect(() => { setPath([]); setStatus(''); setBusy(false); return () => { request.current++; if (active.current) { active.current = false; engine.clearAnatomyPath(); } }; }, [selected.id, engine]);
  const mapped = useMemo(() => {
    const map = new Map<string, Structure[]>();
    const all = boot.layers.flatMap(l => l.structures).filter(s => s.layer === selected.layer);
    for (const n of pack?.notes ?? []) {
      if ((n.type === 'nerve') !== (selected.layer === 'nerves')) continue;
      const names = [n.latinName ?? '', n.name, ...(n.synonyms??[]).filter(s=>s.length>5), ...(n.meshes?.length === 1 ? n.meshes : [])].map(key).filter(Boolean);
      const matches = all.filter(s => [s.latin, s.dutch, ...s.dutchSynonyms].some(x => names.includes(key(x))));
      const compatible = matches.filter(s => selected.side === 'midline' || s.side === selected.side || s.side === 'midline');
      if (compatible.length) map.set(n.id, compatible);
    }
    return map;
  }, [pack, boot, selected.layer, selected.side]);
  const root = [...mapped.entries()].find(([, ss]) => ss.some(s => s.id === selected.id))?.[0];
  const steps = path.length && path[0] === root ? path : root ? [root] : [];
  const tip = steps[steps.length - 1];
  const noteById = new Map((pack?.notes ?? []).map(n => [n.id, n]));
  const options = (pack?.edges ?? []).flatMap(e => {
    const other = e.from === tip ? e.to : e.to === tip ? e.from : null;
    return other && !steps.includes(other) ? [{ other, edge: e }] : [];
  });
  const extend = (forward:boolean) => {
    const next=[...steps];
    while(next.length<16){
      const last=next[next.length-1];
      const candidates=new Set((pack?.edges??[]).flatMap(e=>{
        if(e.relation==='downstream')return [];
        const id=e.from===last?e.to:e.to===last?e.from:null;
        const withFlow=e.relation==='drains_to'?e.from===last:e.to===last;
        return id && withFlow===forward && !next.includes(id)?[id]:[];
      }));
      if(candidates.size!==1) break;
      next.push([...candidates][0]!);
    }
    return next;
  };
  const show = async (next: string[]) => {
    const token = ++request.current;
    setPath(next); setBusy(true); setStatus('');
    const ids = [...new Set([selected.id, ...next.slice(1).flatMap(id => (mapped.get(id) ?? []).map(s => s.id))])];
    try {
      active.current = true;
      const count = await engine.showAnatomyPath(ids);
      if (token === request.current) setStatus(count ? (nl ? count + ' structuren weergegeven' : count + ' structures displayed') : (nl ? 'Geen model beschikbaar' : 'No model available'));
    } catch { if (token === request.current) setStatus(nl ? 'Laden mislukt' : 'Unable to load'); }
    finally { if (token === request.current) setBusy(false); }
  };
  if (!pack) return <p className="muted small">{error ? (nl ? 'Relatiegegevens niet beschikbaar.' : 'Relationship data unavailable.') : (nl ? 'Banen laden…' : 'Loading pathways…')}</p>;
  if (!root || !pack.edges.some(e => e.to === root || e.from === root)) return <p className="muted small">{nl ? 'Geen vastgelegde aansluitende baan voor dit onderdeel.' : 'No recorded connecting pathway for this structure.'}</p>;
  return <section className="trace-panel" aria-label={nl ? 'Baan volgen' : 'Trace pathway'}>
    <h4>{selected.layer === 'nerves' ? (nl ? 'Zenuwbaan volgen' : 'Trace nerve pathway') : (nl ? 'Vaatbaan volgen' : 'Trace vessel pathway')}</h4>
    {selected.layer==='vessels'&&<><small>{nl?'Volg geregistreerde verbindingen tot de volgende splitsing. Kies daar zelf de tak.':'Follow recorded links to the next fork, then choose a branch.'}</small>
      <div className="dissect-buttons">{[true,false].map(forward=>{
        const route=extend(forward);
        return <button type="button" className="chip" key={String(forward)} disabled={busy||route.length===steps.length} onClick={()=>void show(route)}>{forward?(nl?'Met de stroom':'With flow'):(nl?'Tegen de stroom':'Against flow')} (+{route.length-steps.length})</button>;
      })}</div></>}
    <ol>{steps.map((id,i) => <li key={id}><button type="button" className="chip" disabled={busy} onClick={()=>void show(steps.slice(0,i+1))}>{noteById.get(id)?.latinName ?? noteById.get(id)?.name}{!mapped.has(id) && <small> · {nl ? 'geen 3D-model' : 'no 3D model'}</small>}</button></li>)}</ol>
    <div className="trace-neighbours">{options.map(({ other, edge }) => <button key={other + edge.relation} type="button" className="chip" disabled={busy || steps.length >= 16} onClick={() => void show([...steps, other])}>{(edge.relation==='continuation_of'?edge.to===tip:edge.from===tip)?'→ ':'← '}{noteById.get(other)?.latinName ?? noteById.get(other)?.name} · {edge.relation === 'drains_to' ? (nl ? 'afvoer' : 'drainage') : edge.relation === 'downstream' ? (nl ? 'zenuwkaart' : 'nerve map') : (nl ? 'verbinding' : 'connection')}</button>)}</div>
    <div className="dissect-buttons">
      <button type="button" className="chip" disabled={busy} onClick={() => void show(steps)}>{nl ? 'Toon baan in 3D' : 'Show pathway in 3D'}</button>
      <button type="button" className="chip" disabled={busy || steps.length < 2} onClick={() => void show(steps.slice(0, -1))}>{nl ? 'Stap terug' : 'Step back'}</button>
      <button type="button" className="chip" onClick={() => { request.current++; active.current = false; engine.clearAnatomyPath(); setPath([]); setBusy(false); setStatus(''); }}>{nl ? 'Herstellen' : 'Reset'}</button>
    </div>
    <small role="status">{busy ? (nl ? 'Model laden…' : 'Loading model…') : status}</small>
    <small>{nl ? 'Bron: Live Anatomy Atlas / MRCS (conceptdata). Alleen gedocumenteerde relaties; geen garantie op volledige of fysiek aaneengesloten banen.' : 'Source: Live Anatomy Atlas / MRCS (draft data). Recorded relationships only; paths may be incomplete or physically discontinuous.'}</small>
  </section>;
}

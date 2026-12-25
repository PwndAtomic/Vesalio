// Zenuwkaarten: lesion maps of Live Anatomy Atlas (brachial plexus, lumbosacral plexus, cranial nerves, thorax, abdomen and pelvis, spine). Pick a nerve or a pathway: roots, how it is injured, what stops working, what you feel, and "Toon in 3D".
// The texts are English and marked "draft" by their authors. Muscles of a nerve come from the links in the MRCS notes.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Bootstrap, LayerId, Structure } from '../../shared/types';
import type { ViewerEngine } from '../viewer/engine';
import { Icon } from './States';
import '../course.css';
import '../mrcs.css';
import '../tools.css';

interface Node { id: string; region: string; label: string; shortLabel?: string; level?: string; roots?: string; downstreamNerveIds?: string[]; directNerveRecordIds?: string[]; extraHighlightIds?: string[]; eponymOrMechanism?: string; motorSummary?: string; sensoryDeficit?: string; clinicalPicture?: string; source?: string; status?: string; schematicOnlyInModel?: boolean }
interface Region { id: string; title: string; subtitle?: string; description?: string; defaultLesionId?: string }
interface Maps { regions: Region[]; nodes: Node[] }
interface Note { id: string; type: string; name: string; latinName?: string; synonyms?: string[]; meshes?: string[]; facts?: { relation: string; target: string }[] }
interface Eng { ensureLayer(id: LayerId): Promise<void>; courseShow(only: string[], highlight: string[], focus: string[], angle: number | null): void; courseClear(): void; setViewInsets(top: number, bottom: number): void }

const REGION_NL: Record<string, [string, string]> = {
  'upper-limb': ['Plexus brachialis (C5–T1)', 'Arm · laesiekaart'],
  'lower-limbs': ['Plexus lumbosacralis (L2–S3)', 'Been · laesiekaart'],
  'head-neck': ['Hersenzenuwen (I–XII) en sympathicus', 'Hoofd en hals · uitgang schedelbasis'],
  thorax: ['Zenuwen van mediastinum en borstwand', 'Borstkas · chirurgische zenuwkaart'],
  'abdomen-pelvis': ['Lies, bekkenbodem en cauda equina', 'Buik en bekken · hernia en bekkenkaart'],
  'back-spine': ['Ruggenmergbanen en cauda equina', 'Rug en wervelkolom · trauma'],
};
const LEVEL_NL: Record<string, string> = { root: 'Wortel', trunk: 'Truncus', division: 'Divisie', cord: 'Fasciculus', branch: 'Tak', terminal: 'Eindtak' };
const norm = (x: string): string => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\b(dexter|dextra|dextrum|sinister|sinistra|sinistrum|left|right)\b/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

export function NerveMapTab({ boot, engine, onClose }: { boot: Bootstrap; engine: ViewerEngine; onClose: () => void }) {
  const ce = engine as unknown as Eng;
  const en = document.documentElement.lang === 'en';
  const [maps, setMaps] = useState<Maps | null | 'loading'>('loading');
  const [notes, setNotes] = useState<Note[]>([]);
  const [region, setRegion] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [open, setOpen] = useState(true);
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void fetch('data-mrcs/nervemaps.json').then((r) => (r.ok ? (r.json() as Promise<Maps>) : null)).catch(() => null).then(setMaps);
    void fetch('data-mrcs/structures.json').then((r) => (r.ok ? (r.json() as Promise<{ notes: Note[] }>) : null)).catch(() => null).then((d) => setNotes(d?.notes ?? []));
  }, []);
  useEffect(() => {
    if (window.innerWidth >= 900) ce.setViewInsets(0, 0); else ce.setViewInsets(70, open ? Math.round(window.innerHeight * 0.56) : 150);
    return () => { ce.setViewInsets(0, 0); ce.courseClear(); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { body.current?.scrollTo({ top: 0 }); }, [sel, region]);

  const data = maps && maps !== 'loading' ? maps : null;
  const byId = useMemo(() => new Map(notes.map((n) => [n.id, n])), [notes]);
  const structById = useMemo(() => { const m = new Map<string, Structure>(); for (const l of boot.layers) for (const s of l.structures) m.set(s.id, s); return m; }, [boot]);
  const index = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const s of structById.values()) for (const n of [s.latin, s.dutch, ...s.dutchSynonyms, s.meshName ?? '']) { const k = norm(n); if (k) { const a = m.get(k); if (a) a.push(s.id); else m.set(k, [s.id]); } }
    return m;
  }, [structById]);
  const idsForNote = (n: Note): string[] => { const out = new Set<string>(); for (const k of [n.latinName ?? '', n.name, ...(n.meshes ?? []), ...(n.synonyms ?? [])]) for (const id of index.get(norm(k)) ?? []) out.add(id); return [...out]; };
  const idsForKey = (key: string): string[] => { const n = byId.get(key); return n ? idsForNote(n) : (index.get(norm(key.replace(/-/g, ' '))) ?? []); };

  const node = data && sel ? data.nodes.find((n) => n.id === sel) : undefined;
  const nodes = data ? data.nodes.filter((n) => n.region === region) : [];
  const show = async (ids: string[]): Promise<void> => {
    const ss = [...new Set(ids)].map((id) => structById.get(id)).filter((s): s is Structure => !!s);
    for (const l of new Set(ss.map((s) => s.layer))) await ce.ensureLayer(l);
    if (ss.length) ce.courseShow([], ss.map((s) => s.id), ss.map((s) => s.id), null);
  };

  const header = (title: string, back: (() => void) | null) => (
    <header className="crs-top">
      {back ? <button className="atlas-x" onClick={back} aria-label={en ? 'Back' : 'Terug'}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 5-7 7 7 7" /></svg></button> : <span className="crs-gap" />}
      <h1>{title}</h1>
      <button className="crs-fold" onClick={() => setOpen((v) => !v)} aria-label={en ? (open ? 'Collapse' : 'Expand') : (open ? 'Inklappen' : 'Uitklappen')}>{open ? '⌄' : '⌃'}</button>
      <button className="atlas-x" onClick={onClose} aria-label={en ? 'Close' : 'Sluiten'}><Icon name="close" size={18} /></button>
    </header>
  );

  let content: JSX.Element;
  if (maps === 'loading') content = <div className="atlas-empty"><span className="spinner" /></div>;
  else if (!data || data.nodes.length === 0) content = <div className="atlas-empty">{en ? "The nerve maps are not in the app yet. Run the “MRCS import” workflow in the private repository and build the app again." : "De zenuwkaarten zijn nog niet in de app gezet. Start de workflow “MRCS import” in de private repository en bouw de app opnieuw."}</div>;
  else if (node) {
    const nerveIds = (node.directNerveRecordIds ?? []).flatMap(idsForKey);
    const extra = (node.extraHighlightIds ?? []).flatMap(idsForKey);
    const down = new Set([...(node.downstreamNerveIds ?? []), ...(node.directNerveRecordIds ?? [])]);
    const muscles = notes.filter((n) => n.type === 'muscle' && (n.facts ?? []).some((f) => down.has(f.target)));
    const muscleIds = muscles.flatMap(idsForNote);
    const rows: [string, string | undefined][] = [[en ? 'Roots' : 'Wortels', node.roots], [en ? 'How it goes wrong' : 'Hoe het misgaat', node.eponymOrMechanism], [en ? 'Motor' : 'Motorisch', node.motorSummary], [en ? 'Sensation' : 'Gevoel', node.sensoryDeficit], [en ? 'Clinical picture' : 'Klinisch beeld', node.clinicalPicture]];
    content = (
      <div className="crs-scroll" ref={body}>
        <p className="crs-tags">{node.level && <span>{(en ? node.level.charAt(0).toUpperCase() + node.level.slice(1) : LEVEL_NL[node.level] ?? node.level)}</span>}{node.roots && <span>{node.roots}</span>}</p>
        <div className="crs-actions">
          <button className="study-test" disabled={nerveIds.length + extra.length === 0} onClick={() => void show([...nerveIds, ...extra])}>{en ? "Show nerve" : "Toon zenuw"}</button>
          {muscleIds.length > 0 && <button className="study-test alt" onClick={() => void show([...nerveIds, ...extra, ...muscleIds])}>{en ? 'With muscles' : 'Met spieren'} ({muscles.length})</button>}
        </div>
        {nerveIds.length + extra.length === 0 && <p className="crs-note">{node.schematicOnlyInModel ? (en ? 'This pathway is schematic only and is not a part of the model.' : 'Deze baan is alleen schematisch en zit niet als onderdeel in het model.') : (en ? 'This part is not in the model you are using.' : 'Dit onderdeel zit niet in het model dat je nu gebruikt.')}</p>}
        {rows.filter(([, t]) => t).map(([k, t]) => <section key={k}><h3 className="crs-h">{k}</h3><p className="mr-text">{t}</p></section>)}
        {muscles.length > 0 && <section><h3 className="crs-h">{en ? "Muscles supplied by this nerve" : "Spieren die deze zenuw voorziet"}</h3><p className="mr-text">{muscles.map((m) => m.name).join(', ')}</p></section>}
        {node.source && <p className="crs-meta">{en ? 'Source' : 'Bron'}: {node.source}</p>}
        <p className="crs-note">{en ? "The texts are marked as draft by their authors. Use them to study with, not for clinical decisions." : "Teksten zijn Engels en door de makers als concept gemarkeerd. Gebruik ze om mee te studeren, niet voor klinische beslissingen."}</p>
      </div>
    );
  } else if (region) {
    const meta = data.regions.find((r) => r.id === region);
    content = (
      <div className="crs-scroll" ref={body}>
        <p className="crs-lead">{(en ? meta?.subtitle : REGION_NL[region]?.[1] ?? meta?.subtitle)}{en ? ". Pick a nerve or pathway to simulate a lesion." : ". Kies een zenuw of baan om een laesie na te bootsen."}</p>
        {nodes.map((n) => <button key={n.id} className="crs-row" onClick={() => setSel(n.id)}><strong>{n.shortLabel ?? n.label}</strong><span>{n.roots ?? ''}</span></button>)}
      </div>
    );
  } else {
    content = (
      <div className="crs-scroll" ref={body}>
        <p className="crs-lead">{en ? "Six lesion maps by region: what stops working, how it happens and which muscles are involved." : "Zes kaarten met laesies per regio: wat valt er uit, hoe ontstaat het, en welke spieren zijn betrokken."}</p>
        {data.regions.map((r, i) => <button key={r.id} className="crs-block" onClick={() => setRegion(r.id)}><span className="crs-num">{String(i + 1).padStart(2, '0')}</span><span className="crs-btxt"><strong>{(en ? r.title : REGION_NL[r.id]?.[0] ?? r.title)}</strong><span>{(en ? r.subtitle : REGION_NL[r.id]?.[1] ?? r.subtitle)}</span></span><em>{data.nodes.filter((n) => n.region === r.id).length}</em></button>)}
        <p className="crs-credit">{en ? 'Based on the nerve maps of' : 'Naar de zenuwkaarten van'} <a href="https://github.com/musi27/live-anatomy-atlas" target="_blank" rel="noreferrer">Live Anatomy Atlas</a>{en ? " (see their licence). For study only." : " (zie hun licentie). Alleen voor studie."}</p>
      </div>
    );
  }

  const title = node ? (node.shortLabel ?? node.label) : region ? (en ? (data?.regions.find((r) => r.id === region)?.title ?? 'Nerve map') : (REGION_NL[region]?.[0] ?? 'Zenuwkaart')) : (en ? 'Nerve maps' : 'Zenuwkaarten');
  const back = node ? () => setSel(null) : region ? () => setRegion('') : null;
  return (
    <div className={'crs-sheet' + (open ? '' : ' small')}>
      {header(title, back)}
      {content}
    </div>
  );
}

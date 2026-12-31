// Zenuwkaarten / Nerve maps: lesion maps of Live Anatomy Atlas (brachial plexus, lumbosacral plexus, cranial nerves, thorax, abdomen and pelvis, spine). Pick a nerve or a pathway: roots, how it is injured, what stops working, what you feel, and "Toon in 3D".
// The texts of the maps are English and marked "draft" by their authors. Muscles of a nerve come from the links in the MRCS notes.
// Same rules as the Course: the left panels close while this tab is open (button at the top left to show them), the shown nerve and muscles are fitted and centred in the free part of the window (computer),
// and the interface follows the language of the app (html lang attribute): Dutch or English (see ui/courseLayout.tsx).
// NOTE: scripts/global-patch2.mjs also translates this file at build time. It adds the line "const en = ..." after "const ce = engine as unknown as Eng;" unless that exact pair of lines is already there,
// so the two lines below must stay together in this order and with this spacing, or the build fails with "The symbol en has already been declared".
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Bootstrap, LayerId, Structure } from '../../shared/types';
import type { ViewerEngine } from '../viewer/engine';
import { Icon } from './States';
import { CourseDockButton, cancelFit, scheduleFit, useCourseLayout } from './courseLayout';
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
const LEVEL_EN: Record<string, string> = { root: 'Root', trunk: 'Trunk', division: 'Division', cord: 'Cord', branch: 'Branch', terminal: 'Terminal branch' };
const norm = (x: string): string => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\b(dexter|dextra|dextrum|sinister|sinistra|sinistrum|left|right)\b/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

export function NerveMapTab({ boot, engine, onClose }: { boot: Bootstrap; engine: ViewerEngine; onClose: () => void }) {
  const ce = engine as unknown as Eng;
  const en = document.documentElement.lang === 'en';
  const T = (nl: string, e: string): string => (en ? e : nl);
  const [maps, setMaps] = useState<Maps | null | 'loading'>('loading');
  const [notes, setNotes] = useState<Note[]>([]);
  const [region, setRegion] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [open, setOpen] = useState(true);
  const [side, setSide] = useState<'dexter' | 'sinister' | 'both'>('dexter');
  const [withMuscles, setWithMuscles] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const [dock, setDock] = useCourseLayout(engine);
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
  const regionTitle = (r: Region): string => (en ? r.title : REGION_NL[r.id]?.[0] ?? r.title);
  const regionSub = (r: Region): string | undefined => (en ? r.subtitle : REGION_NL[r.id]?.[1] ?? r.subtitle);
  const direct = (node?.directNerveRecordIds ?? []).flatMap(idsForKey);
  const extra = (node?.extraHighlightIds ?? []).flatMap(idsForKey);
  const down = new Set([...(node?.downstreamNerveIds ?? []), ...(node?.directNerveRecordIds ?? [])]);
  const muscles = notes.filter((n) => n.type === 'muscle' && (n.facts ?? []).some((f) => f.relation==='innervated_by' && down.has(f.target)));
  const [targetMuscle,setTargetMuscle]=useState('');
  const chosenMuscle=muscles.find(m=>m.id===targetMuscle);
  const muscleIds = (chosenMuscle?[chosenMuscle]:muscles).flatMap(idsForNote);
  const primary = direct.length ? direct : extra;
  const hasBoth = primary.some((id) => structById.get(id)?.side === 'dexter') && primary.some((id) => structById.get(id)?.side === 'sinister');
  const sided = (ids: string[]) => ids.filter((id) => !hasBoth || side === 'both' || structById.get(id)?.side === side || structById.get(id)?.side === 'midline');
  const focusIds = [...new Set(sided(withMuscles&&chosenMuscle&&muscleIds.length?[...primary,...muscleIds]:primary))];
  const shownIds = [...new Set(sided([...direct, ...extra, ...(withMuscles ? muscleIds : [])]))];
  const focusKey = focusIds.join('|'), shownKey = shownIds.join('|');
  useEffect(() => {
    const token = ++request.current;
    cancelFit();
    if (!node || !focusIds.length) { setBusy(false); setFailed(false); return; }
    setBusy(true); setFailed(false);
    void (async () => {
      try {
        const ss = shownIds.map((id) => structById.get(id)).filter((s): s is Structure => !!s);
        for (const l of new Set(ss.map((s) => s.layer))) {
          await ce.ensureLayer(l);
          if (token !== request.current) return;
        }
        const shown = shownIds.filter((id) => engine.hasEntry(id));
        const focal = focusIds.filter((id) => engine.hasEntry(id));
        if (!focal.length) { setFailed(true); return; }
        ce.courseShow([], shown, focal, null);
        scheduleFit(engine, focal);
      } catch { if (token === request.current) setFailed(true); }
      finally { if (token === request.current) setBusy(false); }
    })();
    return () => { request.current++; cancelFit(); };
  }, [node?.id, focusKey, shownKey, engine]); // focus and visible IDs fully describe this request

  const header = (title: string, back: (() => void) | null) => (
    <header className="crs-top">
      {back ? <button className="atlas-x" onClick={back} aria-label={T('Terug', 'Back')}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 5-7 7 7 7" /></svg></button> : <span className="crs-gap" />}
      <h1>{title}</h1>
      <button className="crs-fold" onClick={() => setOpen((v) => !v)} aria-label={open ? T('Inklappen', 'Collapse') : T('Uitklappen', 'Expand')}>{open ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg> : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6" /></svg>}</button>
      <button className="atlas-x" onClick={onClose} aria-label={T('Sluiten', 'Close')}><Icon name="close" size={18} /></button>
    </header>
  );

  let content: JSX.Element;
  if (maps === 'loading') content = <div className="atlas-empty"><span className="spinner" /></div>;
  else if (!data || data.nodes.length === 0) content = <div className="atlas-empty">{T('{en ? "The nerve maps are not in the app yet. Run the “MRCS import” workflow in the private repository and build the app again." : "De zenuwkaarten zijn nog niet in de app gezet. Start de workflow “MRCS import” in de private repository en bouw de app opnieuw."}', 'The nerve maps are not in the app yet. Run the workflow “MRCS import” in the private repository and build the app again.')}</div>;
  else if (node) {
    const rows: [string, string | undefined][] = [[T('Wortels', 'Roots'), node.roots], [T('Hoe het misgaat', 'How it goes wrong'), node.eponymOrMechanism], [T('Motorisch', 'Motor'), node.motorSummary], [T('Gevoel', 'Sensation'), node.sensoryDeficit], [T('Klinisch beeld', 'Clinical picture'), node.clinicalPicture]];
    content = (
      <div className="crs-scroll" ref={body}>
        <p className="crs-tags">{node.level && <span>{(en ? LEVEL_EN : LEVEL_NL)[node.level] ?? node.level}</span>}{node.roots && <span>{node.roots}</span>}</p>
        {hasBoth && <div className="crs-actions" role="group" aria-label={T('Lichaamszijde', 'Body side')}>
          {([['sinister', T('Links', 'Left')], ['dexter', T('Rechts', 'Right')], ['both', T('Beide', 'Both')]] as const).map(([id, label]) => <button key={id} className={'chip' + (side === id ? ' on' : '')} aria-pressed={side === id} onClick={() => setSide(id)}>{label}</button>)}
        </div>}
        <div className="crs-actions">
          <button className="study-test" aria-pressed={!withMuscles} disabled={!primary.length} onClick={() => { setWithMuscles(false); if (focusIds.length) scheduleFit(engine, focusIds); }}>{T('Toon zenuw', 'Show nerve')}</button>
          {muscleIds.length > 0 && <button className="study-test alt" aria-pressed={withMuscles} onClick={() => setWithMuscles(true)}>{T('Met spieren', 'With muscles')} ({muscles.length})</button>}
        </div>
        {busy && <p className="crs-note" role="status">{T('Model laden…', 'Loading model…')}</p>}
        {failed && <p className="crs-note" role="status">{T('Het model kon niet worden geladen.', 'The model could not be loaded.')}</p>}
        {!primary.length && <p className="crs-note">{node.schematicOnlyInModel ? T((en ? 'This pathway is schematic only and is not a part of the model.' : 'Deze baan is alleen schematisch en zit niet als onderdeel in het model.'), 'This pathway is only schematic and is not a part of the model.') : T((en ? 'This part is not in the model you are using.' : 'Dit onderdeel zit niet in het model dat je nu gebruikt.'), 'This part is not in the model you are using now.')}</p>}
        {rows.filter(([, t]) => t).map(([k, t]) => <section key={k}><h3 className="crs-h">{k}</h3><p className="mr-text">{t}</p></section>)}
        {muscles.length > 0 && <section><h3 className="crs-h">{T('Spieren die deze zenuw voorziet', 'Muscles this nerve supplies')}</h3><div className="crs-actions"><button className="study-test alt" onClick={()=>{setTargetMuscle('');setWithMuscles(true);}}>{T('Alle doelspieren','All target muscles')}</button>{muscles.map(m=><button key={m.id} className="study-test alt" disabled={!idsForNote(m).length} aria-pressed={withMuscles&&chosenMuscle?.id===m.id} onClick={()=>{setTargetMuscle(m.id);setWithMuscles(true);}}>{m.latinName||m.name}</button>)}</div></section>}
        {node.source && <p className="crs-meta">{T('Bron', 'Source')}: {node.source}</p>}
        <p className="crs-note">{T('Teksten zijn Engels en door de makers als concept gemarkeerd. Gebruik ze om mee te studeren, niet voor klinische beslissingen.', 'The texts are marked as drafts by their authors. Use them to study, not for clinical decisions.')}</p>
      </div>
    );
  } else if (region) {
    const meta = data.regions.find((r) => r.id === region);
    content = (
      <div className="crs-scroll" ref={body}>
        <p className="crs-lead">{meta ? regionSub(meta) : ''}. {T('Kies een zenuw of baan om een laesie na te bootsen.', 'Pick a nerve or pathway to imitate a lesion.')}</p>
        {nodes.map((n) => <button key={n.id} className="crs-row" onClick={() => { setWithMuscles(false); setTargetMuscle('');setSel(n.id); }}><strong>{n.shortLabel ?? n.label}</strong><span>{n.roots ?? ''}</span></button>)}
      </div>
    );
  } else {
    content = (
      <div className="crs-scroll" ref={body}>
        <p className="crs-lead">{T('Zes kaarten met laesies per regio: wat valt er uit, hoe ontstaat het, en welke spieren zijn betrokken.', 'Six lesion maps by region: what stops working, how it happens, and which muscles are involved.')}</p>
        {data.regions.map((r, i) => <button key={r.id} className="crs-block" onClick={() => setRegion(r.id)}><span className="crs-num">{String(i + 1).padStart(2, '0')}</span><span className="crs-btxt"><strong>{regionTitle(r)}</strong><span>{regionSub(r)}</span></span><em>{data.nodes.filter((n) => n.region === r.id).length}</em></button>)}
        <p className="crs-credit">{T('Naar de zenuwkaarten van ', 'After the nerve maps of ')}<a href="https://github.com/musi27/live-anatomy-atlas" target="_blank" rel="noreferrer">Live Anatomy Atlas</a>{T(' (zie hun licentie). Alleen voor studie.', ' (see their licence). For study only.')}</p>
      </div>
    );
  }

  const cur = region ? data?.regions.find((r) => r.id === region) : undefined;
  const title = node ? (node.shortLabel ?? node.label) : cur ? regionTitle(cur) : region ? T('Zenuwkaart', 'Nerve map') : T('Zenuwkaarten', 'Nerve maps');
  const back = node ? () => setSel(null) : region ? () => setRegion('') : null;
  return (
    <>
      <CourseDockButton dock={dock} onToggle={() => setDock((v) => !v)} en={en} />
      <div className={'crs-sheet' + (open ? '' : ' small')}>
        {header(title, back)}
        {content}
      </div>
    </>
  );
}

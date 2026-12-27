// Cursus: the guided labs of Anatomy Studio (MIT) on the BodyParts3D model. Steps light up the parts in 3D, questions are answered on the model (tap), by choice or by typing,
// and a spaced review schedule (1, 3, 7, 14, 30 days) tells which lab to repeat.
// Language: with the app in Dutch the Dutch text from public/data-course/nl.json is laid over the English one; with the app in English only the English text and English buttons are shown.
// Parts: the course names its parts by BodyParts3D file number (FJ...). The model data of each structure carries that number (bodyparts3dFile), which is what the lookup uses.
// Layout: while the course is open the body gets the class crs-open (src/renderer/courseDock.css): the left panels are closed and, on the computer, the 3D view shrinks to the free left part of the window.
// A button at the top left shows or hides the left dock (class crs-dock). On the computer the camera is then moved so that the shown parts (or the whole body) fit and are centred in that free part.
import { useEffect, useMemo, useRef, useState } from 'react';
import { bodyPartsAvailable } from '../extras/modelSwitch';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import type { Bootstrap, LayerId, Structure } from '../../shared/types';
import type { Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import { Icon } from './States';
import '../course.css';
import '../courseDock.css';

interface Step { title: string; text: string; only: string[]; highlight: string[]; angle?: number; focus?: string[]; cue?: string; clinical?: string }
interface Question { prompt: string; recallPrompt?: string; only: string[]; correctIds?: string[]; options?: string[]; correctIndex?: number; explanation: string; answer: string; angle?: number; focus?: string[] }
interface Lab { id: string; title: string; region: string; minutes: number; summary: string; objectives: string[]; steps: Step[]; questions: Question[]; sources: { title: string; url: string }[] }
interface Block { id: string; title: string; summary: string; systems: string[]; lessons: string[]; sections: { title: string; text: string }[]; sources: { title: string; url: string }[] }
interface Data { blocks: Block[]; labs: Lab[]; source?: string; repo?: string }
interface NlLab { title?: string; region?: string; summary?: string; objectives?: string[]; steps?: Partial<Step>[]; questions?: Partial<Question>[]; translated?: boolean }
interface NlBlock { title?: string; summary?: string; systems?: string[]; sections?: { title: string; text: string }[] }
interface Nl { blocks?: Record<string, NlBlock>; labs?: Record<string, NlLab> }
interface Rec { score?: number; total?: number; best?: number; streak?: number; lastTest?: number; nextReview?: number; misses?: number[]; step?: number }

interface CourseEngine {
  ensureLayer(id: LayerId): Promise<void>;
  courseShow(only: string[], highlight: string[], focus: string[], angle: number | null): void;
  courseClear(): void;
  setCourseClick(h: ((id: string | null) => void) | null): void;
  quizFeedback(id: string, kind: 'good' | 'bad'): void;
  setViewInsets(top: number, bottom: number): void;
}

const KEY = 'osteo.course.v1';
const DAY = 86400000;
const INTERVALS = [1, 3, 7, 14, 30];
const load = (): Record<string, Rec> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Rec>; } catch { return {}; } };
const norm = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

function merge<T extends object>(en: T, nl: Partial<T> | undefined): T { return nl ? { ...en, ...Object.fromEntries(Object.entries(nl).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0))) } as T : en; }

// ---- fit the shown parts in the free part of the window (computer only). It waits until the viewer's own camera flight is over, keeps the viewing direction, and only changes the distance and the centre.
/* eslint-disable @typescript-eslint/no-explicit-any */
let fitToken = 0;
function applyFit(e: any, ids: string[], token: number): void {
  const cam = e?.camera as THREE.PerspectiveCamera | undefined;
  const ctl = e?.controls as { target: THREE.Vector3; update(): void } | undefined;
  const entries = e?.entries as Map<string, { root: THREE.Object3D }> | undefined;
  if (!cam || !ctl || !entries) return;
  let box = new THREE.Box3();
  for (const id of ids) { const en = entries.get(id); if (en?.root) box.expandByObject(en.root); }
  if (box.isEmpty() && typeof e.bodyBox === 'function') { try { box = (e.bodyBox() as THREE.Box3).clone(); } catch { /* no body box */ } }
  if (box.isEmpty()) return;
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  if (!(sphere.radius > 0) || !Number.isFinite(sphere.radius)) return;
  const vHalf = THREE.MathUtils.degToRad(cam.fov / 2);
  const hHalf = Math.atan(Math.tan(vHalf) * Math.max(0.2, cam.aspect));
  const dist = Math.min(14, (sphere.radius / Math.sin(Math.min(vHalf, hHalf))) * 1.12);
  const dir = cam.position.clone().sub(ctl.target);
  if (dir.lengthSq() < 1e-8) dir.set(0, 0.2, 1);
  dir.normalize();
  const fromT = ctl.target.clone(), fromP = cam.position.clone();
  const toT = sphere.center.clone(), toP = toT.clone().addScaledVector(dir, dist);
  const start = performance.now(), dur = 380;
  const step = (): void => {
    if (token !== fitToken) return;
    const k = Math.min(1, (performance.now() - start) / dur), s = k * k * (3 - 2 * k);
    ctl.target.lerpVectors(fromT, toT, s);
    cam.position.lerpVectors(fromP, toP, s);
    ctl.update();
    try { e.invalidate?.(); } catch { /* the viewer draws on its own */ }
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function scheduleFit(engine: unknown, ids: string[]): void {
  if (window.innerWidth < 900) return;
  const token = ++fitToken;
  const e = engine as any;
  const t0 = performance.now();
  const tick = (): void => {
    if (token !== fitToken) return;
    const t = performance.now() - t0;
    if (t < 450 || (e?.flying && t < 4000)) { window.setTimeout(tick, 80); return; }
    applyFit(e, ids, token);
  };
  window.setTimeout(tick, 80);
}
const cancelFit = (): void => { fitToken++; };
/* eslint-enable @typescript-eslint/no-explicit-any */

export function CourseTab({ lang, boot, engine, onClose }: { lang: Lang; boot: Bootstrap; engine: ViewerEngine; onClose: () => void }) {
  const dutch = lang === 'nl';
  const T = (a: string, b: string): string => (dutch ? a : b);
  const ce = engine as unknown as CourseEngine;
  const [data, setData] = useState<Data | null | 'loading'>('loading');
  const [nl, setNl] = useState<Nl>({});
  const [rec, setRec] = useState<Record<string, Rec>>(load);
  const [view, setView] = useState<{ k: 'home' } | { k: 'block'; id: string } | { k: 'lab'; id: string }>({ k: 'home' });
  const [open, setOpen] = useState(true);
  const [dock, setDock] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [bpReady, setBpReady] = useState(false);
  useEffect(() => { let alive = true; void bodyPartsAvailable().then((ok) => { if (alive) setBpReady(ok); }); return () => { alive = false; }; }, []);
  const bp = (() => { try { return localStorage.getItem('osteo.modelSet') === 'bodyparts3d'; } catch { return false; } })();

  useEffect(() => {
    void fetch('data-course/en.json').then((r) => (r.ok ? (r.json() as Promise<Data>) : null)).catch(() => null).then((d) => setData(d));
    void fetch('data-course/nl.json').then((r) => (r.ok ? (r.json() as Promise<Nl>) : {})).catch(() => ({})).then((d) => setNl(d as Nl));
  }, []);
  const save = (next: Record<string, Rec>): void => { setRec(next); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* no storage */ } };

  // the left panels close and the 3D view makes room for the course panel while the course is open; the whole body is fitted in the free part
  useEffect(() => {
    document.body.classList.add('crs-open');
    const kick = (): void => { window.dispatchEvent(new Event('resize')); };
    kick();
    const t1 = window.setTimeout(kick, 120);
    const t2 = window.setTimeout(kick, 340);
    scheduleFit(engine, []);
    return () => {
      cancelFit();
      window.clearTimeout(t1); window.clearTimeout(t2);
      document.body.classList.remove('crs-open');
      document.body.classList.remove('crs-dock');
      kick();
      window.setTimeout(kick, 120);
      window.setTimeout(kick, 340);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.body.classList.toggle('crs-dock', dock); }, [dock]);

  // FJ numbers of the course -> structures of the BodyParts3D model (by the file number stored with each structure, or in its mesh name)
  const fj = useMemo(() => {
    const m = new Map<string, Structure>();
    for (const l of boot.layers) for (const s of l.structures) {
      const file = (s as unknown as { bodyparts3dFile?: string }).bodyparts3dFile;
      const k = file && /^FJ\d+M?$/.test(file) ? file : /FJ\d+M?/.exec(s.meshName ?? '')?.[0];
      if (k && !m.has(k)) m.set(k, s);
    }
    return m;
  }, [boot]);

  useEffect(() => {
    const h = open ? Math.round(window.innerHeight * 0.56) : 150;
    if (window.innerWidth >= 900) ce.setViewInsets(0, 0); else ce.setViewInsets(70, h);
    return () => { ce.setViewInsets(0, 0); ce.courseClear(); ce.setCourseClick(null); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const ov: Nl = dutch ? nl : {};
  const labs = useMemo(() => (data && data !== 'loading' ? data.labs.map((l) => ({ ...merge(l, ov.labs?.[l.id] as Partial<Lab> | undefined), steps: l.steps.map((s, i) => merge(s, ov.labs?.[l.id]?.steps?.[i])), questions: l.questions.map((q, i) => merge(q, ov.labs?.[l.id]?.questions?.[i])), translated: !dutch || !!ov.labs?.[l.id]?.translated })) : []), [data, nl, dutch]); // eslint-disable-line react-hooks/exhaustive-deps
  const blocks = useMemo(() => (data && data !== 'loading' ? data.blocks.map((b) => ({ ...merge(b, ov.blocks?.[b.id] as Partial<Block> | undefined), sections: ov.blocks?.[b.id]?.sections?.length ? ov.blocks[b.id].sections as { title: string; text: string }[] : b.sections })) : []), [data, nl, dutch]); // eslint-disable-line react-hooks/exhaustive-deps
  const labById = (id: string) => labs.find((l) => l.id === id);
  const now = Date.now();
  const due = labs.filter((l) => (rec[l.id]?.nextReview ?? Infinity) <= now);
  const resume = (() => { for (const b of blocks) for (const id of b.lessons) { if (rec[id]?.score == null) return id; } return blocks[0]?.lessons[0]; })();

  const backup = (): void => {
    const blob = new Blob([JSON.stringify({ app: 'Vesalio-cursus', version: 1, records: rec }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'vesalio-cursus-voortgang.json'; a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const restore = (file: File | undefined): void => {
    if (!file) return;
    void file.text().then((t) => { try { const j = JSON.parse(t) as { records?: Record<string, Rec> }; if (j.records && typeof j.records === 'object') save({ ...rec, ...j.records }); } catch { /* not a backup file */ } });
  };

  const top = (title: string, back: (() => void) | null) => (
    <header className="crs-top">
      {back ? <button className="atlas-x" onClick={back} aria-label={T('Terug', 'Back')}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 5-7 7 7 7" /></svg></button> : <span className="crs-gap" />}
      <h1>{title}</h1>
      <button className="crs-fold" onClick={() => setOpen((v) => !v)} aria-label={open ? T('Inklappen', 'Collapse') : T('Uitklappen', 'Expand')}>{open ? '⌄' : '⌃'}</button>
      <button className="atlas-x" onClick={onClose} aria-label={T('Sluiten', 'Close')}><Icon name="close" size={18} /></button>
    </header>
  );

  let body: JSX.Element;
  if (data === 'loading') body = <div className="atlas-empty"><span className="spinner" /></div>;
  else if (!data || labs.length === 0) body = <div className="atlas-empty">{T('De cursusgegevens zijn nog niet in de app gezet. Start de workflow “Course import” in de private repository en bouw de app opnieuw.', 'The course data is not in the app yet. Run the workflow “Course import” in the private repository and build the app again.')}</div>;
  else if (!bp) {
    body = (
      <div className="atlas-empty">
        {T('De labs zijn gemaakt voor de BodyParts3D-set. Je gebruikt nu het Z-Anatomy-model.', 'The labs were made for the BodyParts3D set. You are using the Z-Anatomy model now.')}
        <button className="study-test" disabled={!bpReady} onClick={() => { if (!bpReady) return; try { localStorage.setItem('osteo.modelSet', 'bodyparts3d'); } catch { /* none */ } window.location.reload(); }}>{T('Wissel naar BodyParts3D en herstart', 'Switch to BodyParts3D and restart')}</button>
        {!bpReady && <p>{T('BodyParts3D is niet beschikbaar in deze build.', 'BodyParts3D is unavailable in this build.')}</p>}
      </div>
    );
  } else if (view.k === 'home') {
    body = (
      <div className="crs-scroll">
        <p className="crs-lead">{T(`${labs.length} labs in ${blocks.length} blokken, met 3D-oefeningen, vragen en een herhaalschema. Bij elk lab zie je de onderdelen oplichten op het model.`, `${labs.length} labs in ${blocks.length} blocks, with 3D exercises, questions and a review schedule. In every lab the parts light up on the model.`)}</p>
        {resume && <button className="study-test" onClick={() => setView({ k: 'lab', id: resume })}><Icon name="check" size={18} />{T('Ga verder: ', 'Continue: ')}{labById(resume)?.title}</button>}
        {due.length > 0 && (
          <section className="crs-box"><h3>{T('Herhalen', 'Review')} ({due.length})</h3>
            {due.slice(0, 6).map((l) => <button key={l.id} className="crs-row" onClick={() => setView({ k: 'lab', id: l.id })}><strong>{l.title}</strong><span>{T('score', 'score')} {rec[l.id]?.score}/{rec[l.id]?.total}</span></button>)}
          </section>
        )}
        <h3 className="crs-h">{T('Blokken', 'Blocks')}</h3>
        {blocks.map((b, i) => {
          const done = b.lessons.filter((id) => rec[id]?.score != null).length;
          return (
            <button key={b.id} className="crs-block" onClick={() => setView({ k: 'block', id: b.id })}>
              <span className="crs-num">{String(i + 1).padStart(2, '0')}</span>
              <span className="crs-btxt"><strong>{b.title}</strong><span>{b.summary}</span></span>
              <em>{done}/{b.lessons.length}</em>
            </button>
          );
        })}
        <div className="crs-foot">
          <button className="chip" onClick={backup}>{T('Voortgang bewaren', 'Save progress')}</button>
          <label className="chip">{T('Voortgang herstellen', 'Restore progress')}<input type="file" accept="application/json" hidden onChange={(e) => restore(e.target.files?.[0])} /></label>
        </div>
        <p className="crs-credit">{T('Cursus: ', 'Course: ')}<a href="https://github.com/anaba5is/anatomy-studio" target="_blank" rel="noreferrer">Anatomy Studio</a>{T(' (MIT) · modellen BodyParts3D (CC BY) · in het Nederlands gezet, deels automatisch vertaald en nog niet door een docent nagekeken. Alleen voor studie.', ' (MIT) · models BodyParts3D (CC BY) · for study only.')}</p>
      </div>
    );
  } else if (view.k === 'block') {
    const b = blocks.find((x) => x.id === view.id);
    body = !b ? <div className="atlas-empty">{T('Blok niet gevonden.', 'Block not found.')}</div> : (
      <div className="crs-scroll">
        <p className="crs-lead">{b.summary}</p>
        {b.systems.length > 0 && <p className="crs-tags">{b.systems.map((s) => <span key={s}>{s}</span>)}</p>}
        <h3 className="crs-h">Labs</h3>
        {b.lessons.map((id) => { const l = labById(id); if (!l) return null; const r = rec[id]; return (
          <button key={id} className="crs-row" onClick={() => setView({ k: 'lab', id })}><strong>{l.title}</strong><span>{l.minutes} min{r?.score != null ? ` · ${r.score}/${r.total}` : ''}{!l.translated ? ' · EN' : ''}</span></button>
        ); })}
        <h3 className="crs-h">{T('Lezen', 'Reading')}</h3>
        {b.sections.map((s) => <details key={s.title} className="crs-sec"><summary>{s.title}</summary><p>{s.text}</p></details>)}
        <h3 className="crs-h">{T('Bronnen', 'Sources')}</h3>
        <ul className="crs-src">{b.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a></li>)}</ul>
      </div>
    );
  } else {
    const lab = labById(view.id);
    body = !lab ? <div className="atlas-empty">{T('Lab niet gevonden.', 'Lab not found.')}</div> : <LabRunner key={lab.id} lang={lang} lab={lab} fj={fj} ce={ce} rec={rec[lab.id]} onRec={(r) => save({ ...rec, [lab.id]: { ...rec[lab.id], ...r } })} />;
  }

  const title = view.k === 'home' ? T('Cursus', 'Course') : view.k === 'block' ? blocks.find((x) => x.id === view.id)?.title ?? T('Blok', 'Block') : labById(view.id)?.title ?? 'Lab';
  const back = view.k === 'home' ? null : view.k === 'block' ? () => setView({ k: 'home' }) : () => { const b = blocks.find((x) => x.lessons.includes(view.id)); setView(b ? { k: 'block', id: b.id } : { k: 'home' }); };
  const dockLabel = dock ? T('Linkerpaneel verbergen', 'Hide the left panel') : T('Linkerpaneel tonen', 'Show the left panel');
  return (
    <>
      {createPortal(
        <button className={'crs-dockbtn' + (dock ? ' on' : '')} onClick={() => setDock((v) => !v)} aria-label={dockLabel} aria-pressed={dock} title={dockLabel}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16" />{dock ? <path d="m16 9-3 3 3 3" /> : <path d="m14 9 3 3-3 3" />}</svg>
        </button>,
        document.body,
      )}
      <div ref={sheetRef} className={'crs-sheet' + (open ? '' : ' small')}>
        {top(title, back)}
        {body}
      </div>
    </>
  );
}

function LabRunner({ lang, lab, fj, ce, rec, onRec }: { lang: Lang; lab: Lab & { translated: boolean }; fj: Map<string, Structure>; ce: CourseEngine; rec: Rec | undefined; onRec: (r: Rec) => void }) {
  const dutch = lang === 'nl';
  const T = (a: string, b: string): string => (dutch ? a : b);
  const [mode, setMode] = useState<'intro' | 'les' | 'toets' | 'uitslag'>('intro');
  const [si, setSi] = useState(rec?.step ?? 0);
  const [order, setOrder] = useState<number[]>(() => lab.questions.map((_, i) => i));
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [state, setState] = useState<'open' | 'good' | 'bad' | 'shown'>('open');
  const [tries, setTries] = useState(0);
  const [typed, setTyped] = useState('');
  const [typing, setTyping] = useState(false);
  const [score, setScore] = useState(0);
  const [misses, setMisses] = useState<number[]>([]);
  const [missing, setMissing] = useState(0);
  const correctRef = useRef<Set<string>>(new Set());

  const toS = (ids: string[] | undefined): Structure[] => (ids ?? []).map((id) => fj.get(id)).filter((s): s is Structure => !!s);
  const show = async (only: string[], highlight: string[], focus: string[] | undefined, angle: number | undefined): Promise<void> => {
    const o = toS(only), h = toS(highlight), f = toS(focus);
    setMissing([...only, ...highlight].filter((id, i, a) => a.indexOf(id) === i && !fj.has(id)).length);
    const layers = new Set<LayerId>([...o, ...h, ...f].map((s) => s.layer));
    for (const l of layers) await ce.ensureLayer(l);
    if (o.length + h.length === 0) { ce.courseClear(); return; }
    ce.courseShow(o.map((s) => s.id), h.map((s) => s.id), f.map((s) => s.id), angle ?? null);
    scheduleFit(ce, [...o, ...h].map((s) => s.id)); // fit and centre the shown parts in the free part of the window (computer)
  };

  const step = lab.steps[si];
  useEffect(() => { if (mode === 'les' && step) void show(step.only, step.highlight, step.focus, step.angle); }, [mode, si]); // eslint-disable-line react-hooks/exhaustive-deps
  const q = lab.questions[order[qi] ?? 0];
  useEffect(() => {
    if (mode !== 'toets' || !q) return;
    setPicked(null); setState('open'); setTries(0); setTyped(''); setTyping(false);
    correctRef.current = new Set(toS(q.correctIds).map((s) => s.id));
    void show(q.only, [], q.focus, q.angle);
  }, [mode, qi, order]); // eslint-disable-line react-hooks/exhaustive-deps

  const miss = (): void => setMisses((m) => (m.includes(order[qi]) ? m : [...m, order[qi]]));
  const good = (): void => {
    if (state !== 'open') return;
    setState('good');
    if (tries === 0) setScore((n) => n + 1);
    void show(q.only, q.correctIds ?? [], q.focus, q.angle);
  };
  const wrong = (): void => { setTries((t) => t + 1); miss(); };

  const tapMode = mode === 'toets' && !!q && !q.options && !!q.correctIds && correctRef.current.size > 0 && !typing && state === 'open';
  useEffect(() => {
    if (!tapMode) { ce.setCourseClick(null); return; }
    ce.setCourseClick((id) => {
      if (!id) return;
      const ok = correctRef.current.has(id);
      ce.quizFeedback(id, ok ? 'good' : 'bad');
      if (ok) good(); else wrong();
    });
    return () => ce.setCourseClick(null);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const reveal = (): void => { setState('shown'); miss(); void show(q.only, q.correctIds ?? [], q.focus, q.angle); };
  const checkTyped = (): void => {
    const a = norm(q.answer), t = norm(typed);
    const ok = t.length > 0 && (t === a || (t.length >= 4 && (a.includes(t) || t.includes(a))));
    if (ok) good(); else wrong();
  };
  const pickOption = (i: number): void => {
    if (picked !== null || state !== 'open') return;
    setPicked(i);
    if (i === q.correctIndex) { setState('good'); setScore((n) => n + 1); } else { setState('bad'); miss(); }
  };
  const next = (): void => {
    if (qi + 1 < order.length) { setQi((n) => n + 1); return; }
    if (order.length === lab.questions.length) {
      const full = misses.length === 0;
      const streak = full ? (rec?.streak ?? 0) + 1 : 0;
      const days = full ? INTERVALS[Math.min(streak - 1, INTERVALS.length - 1)] : 1;
      onRec({ score, total: order.length, best: Math.max(score, rec?.best ?? 0), streak, lastTest: Date.now(), nextReview: Date.now() + days * DAY, misses });
    }
    ce.courseClear();
    setMode('uitslag');
  };
  const retake = (only: number[] | null): void => { setOrder(shuffle(only ?? lab.questions.map((_, i) => i))); setQi(0); setScore(0); setMisses([]); setMode('toets'); };
  const stepGo = (n: number): void => { setSi(n); onRec({ step: n }); };

  if (mode === 'intro') {
    return (
      <div className="crs-scroll">
        {dutch && !lab.translated && <p className="crs-note">Deze les is nog niet in het Nederlands vertaald; de tekst is nog Engels.</p>}
        <p className="crs-lead">{lab.summary}</p>
        <h3 className="crs-h">{T('Leerdoelen', 'Learning objectives')}</h3>
        <ul className="crs-obj">{lab.objectives.map((o) => <li key={o}>{o}</li>)}</ul>
        <p className="crs-meta">{lab.region} · {lab.minutes} min · {lab.steps.length} {T('stappen', 'steps')} · {lab.questions.length} {T('vragen', 'questions')}{rec?.score != null ? ` · ${T('beste score', 'best score')} ${rec.best}/${rec.total}` : ''}</p>
        <div className="crs-actions">
          <button className="study-test" onClick={() => { setSi(rec?.step ?? 0); setMode('les'); }}><Icon name="book" size={18} />{rec?.step ? T('Verder met de les', 'Continue the lesson') : T('Begin de les', 'Start the lesson')}</button>
          <button className="study-test alt" onClick={() => retake(null)}><Icon name="check" size={18} />{T('Meteen toetsen', 'Take the test now')}</button>
        </div>
        <h3 className="crs-h">{T('Bronnen', 'Sources')}</h3>
        <ul className="crs-src">{lab.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a></li>)}</ul>
      </div>
    );
  }
  if (mode === 'les' && step) {
    return (
      <div className="crs-scroll">
        <p className="crs-meta">{T('Stap', 'Step')} {si + 1} {T('van', 'of')} {lab.steps.length}</p>
        <h2 className="crs-step">{step.title}</h2>
        <p className="crs-text">{step.text}</p>
        {step.cue && <p className="crs-cue">{step.cue}</p>}
        {step.clinical && <p className="crs-clin"><strong>{T('Klinisch.', 'Clinical.')}</strong> {step.clinical}</p>}
        {missing > 0 && <p className="crs-note">{dutch ? `${missing} onderdeel${missing === 1 ? '' : 'en'} van deze stap zit${missing === 1 ? '' : 'ten'} niet in het BodyParts3D-model.` : `${missing} part${missing === 1 ? '' : 's'} of this step ${missing === 1 ? 'is' : 'are'} not in the BodyParts3D model.`}</p>}
        <div className="crs-actions">
          <button className="chip" disabled={si === 0} onClick={() => stepGo(si - 1)}>{T('Vorige', 'Previous')}</button>
          {si + 1 < lab.steps.length ? <button className="chip on" onClick={() => stepGo(si + 1)}>{T('Volgende', 'Next')}</button> : <button className="chip on" onClick={() => { onRec({ step: 0 }); retake(null); }}>{T('Naar de toets', 'To the test')}</button>}
        </div>
      </div>
    );
  }
  if (mode === 'toets' && q) {
    const spot = !q.options && !!q.correctIds && correctRef.current.size > 0;
    return (
      <div className="crs-scroll">
        <p className="crs-meta">{T('Vraag', 'Question')} {qi + 1} {T('van', 'of')} {order.length} · score {score}</p>
        <h2 className="crs-step">{typing && q.recallPrompt ? q.recallPrompt : q.prompt}</h2>
        {q.options && (
          <div className="atlas-options">
            {q.options.map((o, i) => <button key={o} className={picked === null ? '' : i === q.correctIndex ? 'good' : i === picked ? 'bad' : 'dim'} onClick={() => pickOption(i)}>{o}</button>)}
          </div>
        )}
        {spot && state === 'open' && !typing && <p className="crs-cue">{T('Tik op het model om te antwoorden', 'Tap the model to answer')}{tries > 0 ? T(' · dat was niet goed, probeer nog eens', ' · that was not right, try again') : ''}.</p>}
        {!q.options && state === 'open' && (typing || !spot) && (
          <div className="crs-type">
            <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={T('Typ de naam', 'Type the name')} autoCapitalize="none" autoCorrect="off" onKeyDown={(e) => { if (e.key === 'Enter') checkTyped(); }} />
            <button className="chip on" onClick={checkTyped}>{T('Controleer', 'Check')}</button>
            {tries > 0 && <span className="crs-wrong">{T('Niet goed, probeer nog eens.', 'Not right, try again.')}</span>}
          </div>
        )}
        {!q.options && state === 'open' && (
          <div className="crs-actions">
            {spot && q.recallPrompt && <button className="chip" onClick={() => setTyping((v) => !v)}>{typing ? T('Antwoord op het model', 'Answer on the model') : T('Typ de naam', 'Type the name')}</button>}
            <button className="chip" onClick={reveal}>{T('Toon antwoord', 'Show answer')}</button>
          </div>
        )}
        {state !== 'open' && (
          <div className="crs-fb">
            <strong>{state === 'good' ? T('Goed!', 'Correct!') : state === 'bad' ? T('Niet helemaal.', 'Not quite.') : T('Antwoord:', 'Answer:')}</strong> <span>{q.answer}</span>
            <p>{q.explanation}</p>
            <button className="chip on" onClick={next}>{qi + 1 >= order.length ? T('Uitslag', 'Result') : T('Volgende', 'Next')}</button>
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="crs-scroll">
      <h2 className="crs-step">{T('Uitslag', 'Result')}</h2>
      <p className="atlas-score">{score} / {order.length}</p>
      <p className="crs-text">{misses.length === 0 ? T('Alles goed. De volgende herhaling komt later in het schema.', 'All correct. The next review comes later in the schedule.') : (dutch ? `${misses.length} vraag${misses.length === 1 ? '' : 'en'} gemist. Morgen staat dit lab in je herhaallijst.` : `${misses.length} question${misses.length === 1 ? '' : 's'} missed. This lab is on your review list tomorrow.`)}</p>
      <div className="crs-actions">
        {misses.length > 0 && <button className="study-test" onClick={() => retake(misses)}>{T('Gemiste vragen opnieuw', 'Retry the missed questions')}</button>}
        <button className="study-test alt" onClick={() => retake(null)}>{T('Alles opnieuw', 'Retake everything')}</button>
        <button className="chip" onClick={() => { setMode('intro'); ce.courseClear(); }}>{T('Terug naar het lab', 'Back to the lab')}</button>
      </div>
    </div>
  );
}

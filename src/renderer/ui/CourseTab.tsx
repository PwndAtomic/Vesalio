// Cursus: the guided labs of Anatomy Studio (MIT) on the BodyParts3D model, in Dutch. Steps light up the parts in 3D, questions are answered on the model (tap), by choice or by typing,
// and a spaced review schedule (1, 3, 7, 14, 30 days) tells which lab to repeat. The Dutch text is laid over the English one from public/data-course/nl.json.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Bootstrap, LayerId, Structure } from '../../shared/types';
import type { Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import { Icon } from './States';
import '../course.css';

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

export function CourseTab({ lang, boot, engine, onClose }: { lang: Lang; boot: Bootstrap; engine: ViewerEngine; onClose: () => void }) {
  void lang;
  const ce = engine as unknown as CourseEngine;
  const [data, setData] = useState<Data | null | 'loading'>('loading');
  const [nl, setNl] = useState<Nl>({});
  const [rec, setRec] = useState<Record<string, Rec>>(load);
  const [view, setView] = useState<{ k: 'home' } | { k: 'block'; id: string } | { k: 'lab'; id: string }>({ k: 'home' });
  const [open, setOpen] = useState(true);
  const sheetRef = useRef<HTMLDivElement>(null);
  const bp = (() => { try { return localStorage.getItem('osteo.modelSet') === 'bodyparts3d'; } catch { return false; } })();

  useEffect(() => {
    void fetch('data-course/en.json').then((r) => (r.ok ? (r.json() as Promise<Data>) : null)).catch(() => null).then((d) => setData(d));
    void fetch('data-course/nl.json').then((r) => (r.ok ? (r.json() as Promise<Nl>) : {})).catch(() => ({})).then((d) => setNl(d as Nl));
  }, []);
  const save = (next: Record<string, Rec>): void => { setRec(next); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* no storage */ } };

  // FJ numbers of the course -> structures of the BodyParts3D model
  const fj = useMemo(() => {
    const m = new Map<string, Structure>();
    for (const l of boot.layers) for (const s of l.structures) { const k = /FJ\d+M?/.exec(s.meshName ?? ''); if (k) m.set(k[0], s); }
    return m;
  }, [boot]);

  useEffect(() => {
    const h = open ? Math.round(window.innerHeight * 0.56) : 150;
    if (window.innerWidth >= 900) ce.setViewInsets(0, 0); else ce.setViewInsets(70, h);
    return () => { ce.setViewInsets(0, 0); ce.courseClear(); ce.setCourseClick(null); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const labs = useMemo(() => (data && data !== 'loading' ? data.labs.map((l) => ({ ...merge(l, nl.labs?.[l.id] as Partial<Lab> | undefined), steps: l.steps.map((s, i) => merge(s, nl.labs?.[l.id]?.steps?.[i])), questions: l.questions.map((q, i) => merge(q, nl.labs?.[l.id]?.questions?.[i])), translated: !!nl.labs?.[l.id]?.translated })) : []), [data, nl]);
  const blocks = useMemo(() => (data && data !== 'loading' ? data.blocks.map((b) => ({ ...merge(b, nl.blocks?.[b.id] as Partial<Block> | undefined), sections: nl.blocks?.[b.id]?.sections?.length ? nl.blocks[b.id].sections as { title: string; text: string }[] : b.sections })) : []), [data, nl]);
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
      {back ? <button className="atlas-x" onClick={back} aria-label="Terug"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 5-7 7 7 7" /></svg></button> : <span className="crs-gap" />}
      <h1>{title}</h1>
      <button className="crs-fold" onClick={() => setOpen((v) => !v)} aria-label={open ? 'Inklappen' : 'Uitklappen'}>{open ? '⌄' : '⌃'}</button>
      <button className="atlas-x" onClick={onClose} aria-label="Sluiten"><Icon name="close" size={18} /></button>
    </header>
  );

  let body: JSX.Element;
  if (data === 'loading') body = <div className="atlas-empty"><span className="spinner" /></div>;
  else if (!data || labs.length === 0) body = <div className="atlas-empty">De cursusgegevens zijn nog niet in de app gezet. Start de workflow “Course import” in de private repository en bouw de app opnieuw.</div>;
  else if (!bp) {
    body = (
      <div className="atlas-empty">
        De labs zijn gemaakt voor de BodyParts3D-set. Je gebruikt nu het Z-Anatomy-model.
        <button className="study-test" onClick={() => { try { localStorage.setItem('osteo.modelSet', 'bodyparts3d'); } catch { /* none */ } window.location.reload(); }}>Wissel naar BodyParts3D en herstart</button>
      </div>
    );
  } else if (view.k === 'home') {
    body = (
      <div className="crs-scroll">
        <p className="crs-lead">{labs.length} labs in {blocks.length} blokken, met 3D-oefeningen, vragen en een herhaalschema. Bij elk lab zie je de onderdelen oplichten op het model.</p>
        {resume && <button className="study-test" onClick={() => setView({ k: 'lab', id: resume })}><Icon name="check" size={18} />Ga verder: {labById(resume)?.title}</button>}
        {due.length > 0 && (
          <section className="crs-box"><h3>Herhalen ({due.length})</h3>
            {due.slice(0, 6).map((l) => <button key={l.id} className="crs-row" onClick={() => setView({ k: 'lab', id: l.id })}><strong>{l.title}</strong><span>score {rec[l.id]?.score}/{rec[l.id]?.total}</span></button>)}
          </section>
        )}
        <h3 className="crs-h">Blokken</h3>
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
          <button className="chip" onClick={backup}>Voortgang bewaren</button>
          <label className="chip">Voortgang herstellen<input type="file" accept="application/json" hidden onChange={(e) => restore(e.target.files?.[0])} /></label>
        </div>
        <p className="crs-credit">Cursus: <a href="https://github.com/anaba5is/anatomy-studio" target="_blank" rel="noreferrer">Anatomy Studio</a> (MIT) · modellen BodyParts3D (CC BY) · door jou in het Nederlands gezet; nog niet door een docent nagekeken. Alleen voor studie.</p>
      </div>
    );
  } else if (view.k === 'block') {
    const b = blocks.find((x) => x.id === view.id);
    body = !b ? <div className="atlas-empty">Blok niet gevonden.</div> : (
      <div className="crs-scroll">
        <p className="crs-lead">{b.summary}</p>
        {b.systems.length > 0 && <p className="crs-tags">{b.systems.map((s) => <span key={s}>{s}</span>)}</p>}
        <h3 className="crs-h">Labs</h3>
        {b.lessons.map((id) => { const l = labById(id); if (!l) return null; const r = rec[id]; return (
          <button key={id} className="crs-row" onClick={() => setView({ k: 'lab', id })}><strong>{l.title}</strong><span>{l.minutes} min{r?.score != null ? ` · ${r.score}/${r.total}` : ''}{!l.translated ? ' · EN' : ''}</span></button>
        ); })}
        <h3 className="crs-h">Lezen</h3>
        {b.sections.map((s) => <details key={s.title} className="crs-sec"><summary>{s.title}</summary><p>{s.text}</p></details>)}
        <h3 className="crs-h">Bronnen</h3>
        <ul className="crs-src">{b.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a></li>)}</ul>
      </div>
    );
  } else {
    const lab = labById(view.id);
    body = !lab ? <div className="atlas-empty">Lab niet gevonden.</div> : <LabRunner key={lab.id} lab={lab} fj={fj} ce={ce} rec={rec[lab.id]} onRec={(r) => save({ ...rec, [lab.id]: { ...rec[lab.id], ...r } })} />;
  }

  const title = view.k === 'home' ? 'Cursus' : view.k === 'block' ? blocks.find((x) => x.id === view.id)?.title ?? 'Blok' : labById(view.id)?.title ?? 'Lab';
  const back = view.k === 'home' ? null : view.k === 'block' ? () => setView({ k: 'home' }) : () => { const b = blocks.find((x) => x.lessons.includes(view.id)); setView(b ? { k: 'block', id: b.id } : { k: 'home' }); };
  return (
    <div ref={sheetRef} className={'crs-sheet' + (open ? '' : ' small')}>
      {top(title, back)}
      {body}
    </div>
  );
}

function LabRunner({ lab, fj, ce, rec, onRec }: { lab: Lab & { translated: boolean }; fj: Map<string, Structure>; ce: CourseEngine; rec: Rec | undefined; onRec: (r: Rec) => void }) {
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
        {!lab.translated && <p className="crs-note">Deze les is nog niet in het Nederlands vertaald; de tekst is nog Engels.</p>}
        <p className="crs-lead">{lab.summary}</p>
        <h3 className="crs-h">Leerdoelen</h3>
        <ul className="crs-obj">{lab.objectives.map((o) => <li key={o}>{o}</li>)}</ul>
        <p className="crs-meta">{lab.region} · {lab.minutes} min · {lab.steps.length} stappen · {lab.questions.length} vragen{rec?.score != null ? ` · beste score ${rec.best}/${rec.total}` : ''}</p>
        <div className="crs-actions">
          <button className="study-test" onClick={() => { setSi(rec?.step ?? 0); setMode('les'); }}><Icon name="book" size={18} />{rec?.step ? 'Verder met de les' : 'Begin de les'}</button>
          <button className="study-test alt" onClick={() => retake(null)}><Icon name="check" size={18} />Meteen toetsen</button>
        </div>
        <h3 className="crs-h">Bronnen</h3>
        <ul className="crs-src">{lab.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a></li>)}</ul>
      </div>
    );
  }
  if (mode === 'les' && step) {
    return (
      <div className="crs-scroll">
        <p className="crs-meta">Stap {si + 1} van {lab.steps.length}</p>
        <h2 className="crs-step">{step.title}</h2>
        <p className="crs-text">{step.text}</p>
        {step.cue && <p className="crs-cue">{step.cue}</p>}
        {step.clinical && <p className="crs-clin"><strong>Klinisch.</strong> {step.clinical}</p>}
        {missing > 0 && <p className="crs-note">{missing} onderdeel{missing === 1 ? '' : 'en'} van deze stap zit{missing === 1 ? '' : 'ten'} niet in het BodyParts3D-model.</p>}
        <div className="crs-actions">
          <button className="chip" disabled={si === 0} onClick={() => stepGo(si - 1)}>Vorige</button>
          {si + 1 < lab.steps.length ? <button className="chip on" onClick={() => stepGo(si + 1)}>Volgende</button> : <button className="chip on" onClick={() => { onRec({ step: 0 }); retake(null); }}>Naar de toets</button>}
        </div>
      </div>
    );
  }
  if (mode === 'toets' && q) {
    const spot = !q.options && !!q.correctIds && correctRef.current.size > 0;
    return (
      <div className="crs-scroll">
        <p className="crs-meta">Vraag {qi + 1} van {order.length} · score {score}</p>
        <h2 className="crs-step">{typing && q.recallPrompt ? q.recallPrompt : q.prompt}</h2>
        {q.options && (
          <div className="atlas-options">
            {q.options.map((o, i) => <button key={o} className={picked === null ? '' : i === q.correctIndex ? 'good' : i === picked ? 'bad' : 'dim'} onClick={() => pickOption(i)}>{o}</button>)}
          </div>
        )}
        {spot && state === 'open' && !typing && <p className="crs-cue">Tik op het model om te antwoorden{tries > 0 ? ' · dat was niet goed, probeer nog eens' : ''}.</p>}
        {!q.options && state === 'open' && (typing || !spot) && (
          <div className="crs-type">
            <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Typ de naam" autoCapitalize="none" autoCorrect="off" onKeyDown={(e) => { if (e.key === 'Enter') checkTyped(); }} />
            <button className="chip on" onClick={checkTyped}>Controleer</button>
            {tries > 0 && <span className="crs-wrong">Niet goed, probeer nog eens.</span>}
          </div>
        )}
        {!q.options && state === 'open' && (
          <div className="crs-actions">
            {spot && q.recallPrompt && <button className="chip" onClick={() => setTyping((v) => !v)}>{typing ? 'Antwoord op het model' : 'Typ de naam'}</button>}
            <button className="chip" onClick={reveal}>Toon antwoord</button>
          </div>
        )}
        {state !== 'open' && (
          <div className="crs-fb">
            <strong>{state === 'good' ? 'Goed!' : state === 'bad' ? 'Niet helemaal.' : 'Antwoord:'}</strong> <span>{q.answer}</span>
            <p>{q.explanation}</p>
            <button className="chip on" onClick={next}>{qi + 1 >= order.length ? 'Uitslag' : 'Volgende'}</button>
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="crs-scroll">
      <h2 className="crs-step">Uitslag</h2>
      <p className="atlas-score">{score} / {order.length}</p>
      <p className="crs-text">{misses.length === 0 ? 'Alles goed. De volgende herhaling komt later in het schema.' : `${misses.length} vraag${misses.length === 1 ? '' : 'en'} gemist. Morgen staat dit lab in je herhaallijst.`}</p>
      <div className="crs-actions">
        {misses.length > 0 && <button className="study-test" onClick={() => retake(misses)}>Gemiste vragen opnieuw</button>}
        <button className="study-test alt" onClick={() => retake(null)}>Alles opnieuw</button>
        <button className="chip" onClick={() => { setMode('intro'); ce.courseClear(); }}>Terug naar het lab</button>
      </div>
    </div>
  );
}

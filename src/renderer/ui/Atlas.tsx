// Atlas tab: one page per structure, like an atlas page: a clean picture rendered from the 3D model (several views), the terms of the structure,
// the picture without names (tap it and every name appears), and a quiz with the same picture at the end of the page.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Bootstrap, LayerId, Structure } from '../../shared/types';
import type { Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
// the colour dot of a list row is drawn by Thumb3D (ui/Thumb3D.tsx), which reads tissueColor itself
import { Icon } from './States';
import { SearchIndex, buildSearchDocs } from '../search/searchIndex';
import { getCached, putCached } from '../ios/diskCache';
import { ASTerms } from './ASTerms';
import { shortName } from './asData';
import { Thumb3D } from './Thumb3D';
import '../atlas.css';

interface Point { key: string; latin: string; x: number; y: number }
interface View { url: string; points: Point[] }
interface AtlasEngine { atlasView(id: string, dir: [number, number, number], size?: number): View | null; ensureLayer(id: LayerId): Promise<void> }

const VIEWS: { id: string; dir: [number, number, number]; nl: string; en: string }[] = [
  { id: 'ventral', dir: [0, 0.1, 1], nl: 'Ventraal', en: 'Anterior' }, { id: 'dorsal', dir: [0, 0.1, -1], nl: 'Dorsaal', en: 'Posterior' },
  { id: 'right', dir: [-1, 0.1, 0], nl: 'Dexter', en: 'Dexter' }, { id: 'left', dir: [1, 0.1, 0], nl: 'Sinister', en: 'Sinister' },
  { id: 'top', dir: [0, 1, 0.001], nl: 'Craniaal', en: 'Superior' }, { id: 'bottom', dir: [0, -1, 0.001], nl: 'Caudaal', en: 'Inferior' },
  { id: 'obl1', dir: [-0.7, 0.25, 0.7], nl: 'Ventraal-dexter', en: 'Anterior-dexter' }, { id: 'obl2', dir: [0.7, 0.25, 0.7], nl: 'Ventraal-sinister', en: 'Anterior-sinister' },
  { id: 'obl3', dir: [-0.7, 0.25, -0.7], nl: 'Dorsaal-dexter', en: 'Posterior-dexter' }, { id: 'obl4', dir: [0.7, 0.25, -0.7], nl: 'Dorsaal-sinister', en: 'Posterior-sinister' },
];
const SYSTEMS: { id: LayerId; nl: string; en: string }[] = [
  { id: 'skeleton', nl: 'Skelet', en: 'Skeleton' }, { id: 'joints', nl: 'Gewrichten', en: 'Joints' }, { id: 'ligaments', nl: 'Banden', en: 'Ligaments' },
  { id: 'muscles', nl: 'Spieren', en: 'Muscles' }, { id: 'vessels', nl: 'Vaten', en: 'Vessels' }, { id: 'nerves', nl: 'Zenuwen', en: 'Nerves' }, { id: 'organs', nl: 'Organen', en: 'Organs' },
];
const modelKey = (): string => { try { return localStorage.getItem('osteo.modelSet') === 'bodyparts3d' ? 'bp' : 'z'; } catch { return 'z'; } };
const cache = new Map<string, View | null>();
const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
// (the hex colour helper now lives in ui/Thumb3D.tsx)

interface Props { lang: Lang; boot: Bootstrap; engine: ViewerEngine; onClose: () => void; onShow3D: (id: string) => void; switcher?: ReactNode }

export function Atlas({ lang, boot, engine, onClose, onShow3D, switcher }: Props) {
  const nl = lang === 'nl';
  const [query, setQuery] = useState('');
  const [system, setSystem] = useState<LayerId | 'all'>('all');
  const [onlyTerms, setOnlyTerms] = useState(false);
  const [limit, setLimit] = useState(60);
  const [openId, setOpenId] = useState<string | null>(null);

  const all = useMemo(() => boot.layers.flatMap((l) => l.structures), [boot]);
  const termCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const k of Object.keys(boot.landmarkAnchors ?? {})) { const id = k.split('@')[1]; if (id) m.set(id, (m.get(id) ?? 0) + 1); }
    return m;
  }, [boot]);
  const anyTerms = termCount.size > 0;
  const index = useMemo(() => new SearchIndex(buildSearchDocs(boot.layers, [], boot.regions)), [boot]);
  const list = useMemo(() => {
    const q = query.trim();
    const filter = { layer: system === 'all' ? undefined : system, kind: 'structure' as const };
    if (q) {
      const byId = new Map(all.map(s => [s.id, s]));
      return index.search(q, index.size, filter).map(h => byId.get(h.doc.structureId)).filter((s): s is Structure => !!s);
    }
    return all.filter(s => (system === 'all' || s.layer === system) && (!(onlyTerms && anyTerms) || (termCount.get(s.id) ?? 0) > 0))
      .sort((a, b) => (termCount.get(b.id) ?? 0) - (termCount.get(a.id) ?? 0) || a.latin.localeCompare(b.latin));
  }, [all, query, system, onlyTerms, anyTerms, termCount, index]);
  const systems = SYSTEMS.filter((s) => boot.layers.some((l) => l.id === s.id));
  const idx = openId ? list.findIndex((s) => s.id === openId) : -1;
  const open = openId ? all.find((s) => s.id === openId) ?? null : null;

  if (open) {
    return (
      <div className="atlas">
        <AtlasPage key={open.id} lang={lang} boot={boot} engine={engine} s={open} all={all}
          onBack={() => setOpenId(null)} onShow3D={() => onShow3D(open.id)}
          onPrev={idx > 0 ? () => setOpenId(list[idx - 1].id) : null} onNext={idx >= 0 && idx < list.length - 1 ? () => setOpenId(list[idx + 1].id) : null} />
      </div>
    );
  }
  return (
    <div className="atlas">
      <header className="atlas-top">
        <h1>Atlas</h1>
        <button className="atlas-x" onClick={onClose} aria-label={nl ? 'Sluiten' : 'Close'}><Icon name="close" size={18} /></button>
      </header>
      {switcher}
      <div className="atlas-search"><Icon name="search" size={18} /><input value={query} onChange={(e) => { setQuery(e.target.value); setLimit(60); }} placeholder={nl ? 'Zoek een onderdeel' : 'Search a structure'} inputMode="search" /></div>
      <div className="atlas-chips">
        <button className={'chip' + (system === 'all' ? ' on' : '')} onClick={() => setSystem('all')}>{nl ? 'Alles' : 'All'}</button>
        {systems.map((s) => <button key={s.id} className={'chip' + (system === s.id ? ' on' : '')} onClick={() => { setSystem(s.id); setLimit(60); }}>{nl ? s.nl : s.en}</button>)}
        {anyTerms && <button className={'chip' + (onlyTerms ? ' on' : '')} onClick={() => setOnlyTerms((v) => !v)}>{nl ? 'Met termen' : 'With terms'}</button>}
      </div>
      <ul className="atlas-list">
        {list.slice(0, limit).map((s) => (
          <li key={s.id}>
            <button onClick={() => setOpenId(s.id)}>
              <Thumb3D engine={engine} s={s} />
              <span className="atlas-li-text"><strong lang="la">{shortName(s.latin)}</strong><span>{s.dutch !== s.latin ? s.dutch : (s.dutchSynonyms[0] ?? '')}</span></span>
              {(termCount.get(s.id) ?? 0) > 0 && <em>{termCount.get(s.id)}</em>}
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="atlas-empty">{nl ? 'Niets gevonden.' : 'Nothing found.'}</li>}
        {list.length > limit && <li><button className="atlas-more" onClick={() => setLimit((n) => n + 120)}>{nl ? 'Toon meer' : 'Show more'} ({list.length - limit})</button></li>}
      </ul>
    </div>
  );
}

const DIRS: Record<string, [string, string, string, string]> = {
  ventral: ['Superior', 'Inferior', 'Dexter', 'Sinister'], dorsal: ['Superior', 'Inferior', 'Sinister', 'Dexter'],
  right: ['Superior', 'Inferior', 'Posterior', 'Anterior'], left: ['Superior', 'Inferior', 'Anterior', 'Posterior'],
};
function Dirs({ view }: { view: string }) {
  const d = DIRS[view];
  if (!d) return null;
  return (<div className="atlas-dirs" aria-hidden="true"><span className="t">{d[0]} ↑</span><span className="b">↓ {d[1]}</span><span className="l">← {d[2]}</span><span className="r">{d[3]} →</span></div>);
}

interface PageProps { lang: Lang; boot: Bootstrap; engine: ViewerEngine; s: Structure; all: Structure[]; onBack: () => void; onShow3D: () => void; onPrev: (() => void) | null; onNext: (() => void) | null }

function AtlasPage({ lang, boot, engine, s, all, onBack, onShow3D, onPrev, onNext }: PageProps) {
  const nl = lang === 'nl';
  const [view, setView] = useState('ventral');
  const [data, setData] = useState<View | null | 'loading'>('loading');
  const [show, setShow] = useState(false);
  const [mark, setMark] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(340);
  const ae = engine as unknown as AtlasEngine;

  useEffect(() => {
    let alive = true;
    setData('loading'); setShow(false); setMark(null);
    const k = `${modelKey()}|${s.id}|${view}`;
    if (cache.has(k)) { setData(cache.get(k) ?? null); return; }
    const dir = VIEWS.find((v) => v.id === view)?.dir ?? [0, 0.1, 1];
    void (async () => {
      const hit = await getCached<View>(k);
      if (!alive) return;
      if (hit) { cache.set(k, hit); setData(hit); return; }
      try { await ae.ensureLayer(s.layer); if (s.layer !== 'skeleton') await ae.ensureLayer('skeleton' as LayerId); } catch { /* layer not available */ }
      window.setTimeout(() => {
        if (!alive) return;
        let v: View | null = null;
        try { v = ae.atlasView(s.id, dir, 760); } catch { v = null; }
        cache.set(k, v);
        if (v) void putCached(k, v);
        setData(v);
      }, 30);
    })();
    return () => { alive = false; };
  }, [s.id, s.layer, view]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = boxRef.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth || 340)); ro.observe(el); setW(el.clientWidth || 340);
    return () => ro.disconnect();
  }, [data]);

  const img = data && data !== 'loading' ? data : null;
  const points = img?.points ?? [];
  const crowded = points.length > 6;
  const landmark = (key: string) => boot.landmarks.find((l) => l.id === key.split('@')[0]);
  const labelLayout = useMemo(() => {
    const gap = 24, size = 760;
    const side = (pts: Point[]) => { const sorted = [...pts].sort((a, b) => a.y - b.y); let last = -1e9; return sorted.map((p) => { const y = Math.max((p.y / size) * w, last + gap, 14); last = y; return { p, ly: Math.min(y, w - 14) }; }); };
    return { left: side(points.filter((p) => p.x < size / 2)), right: side(points.filter((p) => p.x >= size / 2)) };
  }, [points, w]);

  return (
    <article className="atlas-page">
      <header className="atlas-top">
        <button className="atlas-x" onClick={onBack} aria-label={nl ? 'Terug' : 'Back'}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 5-7 7 7 7" /></svg></button>
        <span className="atlas-top-title" lang="la">{s.latin}</span>
        <span className="atlas-nav">
          <button disabled={!onPrev} onClick={() => onPrev?.()} aria-label="prev"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg></button>
          <button disabled={!onNext} onClick={() => onNext?.()} aria-label="next"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></button>
        </span>
      </header>
      <div className="atlas-scroll">
        <h2 lang="la">{s.latin}</h2>
        {s.dutch !== s.latin && <p className="atlas-sub">{s.dutch}</p>}
        <p className="atlas-sub small">{boot.regions.find((r) => r.id === s.region)?.latin ?? s.category}</p>

        <div className="atlas-views">{VIEWS.map((v) => <button key={v.id} className={view === v.id ? 'on' : ''} onClick={() => setView(v.id)}>{nl ? v.nl : v.en}</button>)}</div>

        <div className="atlas-figure" ref={boxRef} style={{ height: w }} onClick={() => (crowded ? setMark(null) : setShow((v) => !v))} role="button" aria-label={nl ? 'Namen tonen of verbergen' : 'Show or hide names'}>
          {data === 'loading' && <div className="atlas-loading"><span className="spinner" /></div>}
          {data === null && <div className="atlas-loading muted small">{nl ? 'Geen afbeelding beschikbaar voor dit onderdeel.' : 'No picture available for this structure.'}</div>}
          {img && <img src={img.url} alt={s.latin} draggable={false} />}
          {img && <Dirs view={view} />}
          {img && show && !crowded && (
            <>
              <svg className="atlas-lines" width={w} height={w}>
                {[...labelLayout.left.map((x) => ({ ...x, lx: 10 })), ...labelLayout.right.map((x) => ({ ...x, lx: w - 10 }))].map(({ p, ly, lx }) => (
                  <g key={p.key}><line x1={(p.x / 760) * w} y1={(p.y / 760) * w} x2={lx} y2={ly} /><circle cx={(p.x / 760) * w} cy={(p.y / 760) * w} r={mark === p.key ? 6 : 4} className={mark === p.key ? 'hot' : ''} /></g>
                ))}
              </svg>
              {labelLayout.left.map(({ p, ly }) => <span key={p.key} className="atlas-label l" style={{ top: ly - 11 }} lang="la">{p.latin}</span>)}
              {labelLayout.right.map(({ p, ly }) => <span key={p.key} className="atlas-label r" style={{ top: ly - 11 }} lang="la">{p.latin}</span>)}
            </>
          )}
          {img && crowded && (
            <>
              <svg className="atlas-lines" width={w} height={w}>
                {points.map((p) => (
                  <g key={p.key} onClick={(ev) => { ev.stopPropagation(); setMark(mark === p.key ? null : p.key); }}>
                    <circle className="hit" cx={(p.x / 760) * w} cy={(p.y / 760) * w} r={16} />
                    <circle className={'atlas-dot' + (mark === p.key ? ' hot' : '')} cx={(p.x / 760) * w} cy={(p.y / 760) * w} r={mark === p.key ? 7 : 5} />
                  </g>
                ))}
              </svg>
              {points.filter((p) => p.key === mark).map((p) => <span key={p.key} className="atlas-pop" lang="la" style={{ left: Math.min(Math.max((p.x / 760) * w, 80), w - 80), top: Math.max(4, (p.y / 760) * w - 40) }}>{p.latin}</span>)}
            </>
          )}
          {img && <span className="atlas-hint">{crowded ? (nl ? 'Tik op een stip voor de naam' : 'Tap a dot for its name') : show ? (nl ? 'Tik om namen te verbergen' : 'Tap to hide names') : points.length ? (nl ? 'Tik om alle namen te tonen' : 'Tap to show all names') : (nl ? 'Geen termen in dit aanzicht' : 'No terms in this view')}</span>}
        </div>

        <p className="atlas-desc">{s.description[lang]}</p>

        {points.length > 0 && (
          <section className="atlas-terms">
            <h3>{nl ? 'Termen in dit aanzicht' : 'Terms in this view'}</h3>
            <ol>
              {points.map((p) => (
                <li key={p.key}><button className={mark === p.key ? 'on' : ''} onClick={() => { setShow(true); setMark(mark === p.key ? null : p.key); }}>
                  <strong lang="la">{p.latin}</strong>{landmark(p.key) && landmark(p.key)?.dutch !== landmark(p.key)?.latin && <span>{landmark(p.key)?.dutch}</span>}
                </button></li>
              ))}
            </ol>
          </section>
        )}

        <ASTerms s={s} lang={lang} />

        <AtlasQuiz key={s.id + view + (img ? points.length : 'x')} lang={lang} boot={boot} s={s} all={all} img={img} points={points} w={w} />

        <div className="atlas-actions">
          <button className="study-test" onClick={onShow3D}><Icon name="box" size={18} />{nl ? 'Bekijk in 3D' : 'View in 3D'}</button>
        </div>
      </div>
    </article>
  );
}

interface Q { kind: 'dot' | 'tap' | 'name'; answer: string; options: string[]; target?: Point }

function AtlasQuiz({ lang, boot, s, all, img, points, w }: { lang: Lang; boot: Bootstrap; s: Structure; all: Structure[]; img: View | null; points: Point[]; w: number }) {
  const nl = lang === 'nl';
  const [round, setRound] = useState(0);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [started, setStarted] = useState(false);

  const questions = useMemo<Q[]>(() => {
    if (!img) return [];
    const others = shuffle(boot.landmarks.map((l) => l.latin).filter((x) => !points.some((p) => p.latin.startsWith(x))));
    if (points.length >= 2) {
      const pts = shuffle(points).slice(0, 8);
      return pts.map((p, n): Q => {
        if (n % 2 === 1) return { kind: 'tap', answer: p.key, options: [], target: p };
        const opts = shuffle([p.latin, ...shuffle(points.filter((q) => q.key !== p.key).map((q) => q.latin)).slice(0, 3), ...others]).filter((v, k, a) => a.indexOf(v) === k);
        const four = shuffle([p.latin, ...opts.filter((v) => v !== p.latin).slice(0, 3)]);
        return { kind: 'dot', answer: p.latin, options: four, target: p };
      });
    }
    const same = shuffle(all.filter((x) => x.layer === s.layer && x.id !== s.id && x.latin !== s.latin).map((x) => x.latin)).filter((v, k, a) => a.indexOf(v) === k);
    return [{ kind: 'name', answer: s.latin, options: shuffle([s.latin, ...same.slice(0, 3)]) }];
  }, [img, points, boot, all, s, round]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!img || questions.length === 0) return null;
  const q = questions[i];
  const done = i >= questions.length;
  const answer = (v: string): void => { if (picked !== null) return; setPicked(v); if (v === q.answer) setScore((n) => n + 1); };
  const next = (): void => { setPicked(null); setI((n) => n + 1); };
  const restart = (): void => { setRound((n) => n + 1); setI(0); setPicked(null); setScore(0); };
  const px = (p: Point): { left: number; top: number } => ({ left: (p.x / 760) * w, top: (p.y / 760) * w });

  if (!started) {
    return (
      <section className="atlas-quiz">
        <h3>{nl ? 'Test jezelf' : 'Test yourself'}</h3>
        <p className="muted small">{points.length >= 2 ? (nl ? `${questions.length} vragen met dit plaatje: noem de gemarkeerde term of tik de juiste plek aan.` : `${questions.length} questions on this picture: name the marked term or tap the right spot.`) : (nl ? 'Herken dit onderdeel zonder naam.' : 'Recognise this structure without a name.')}</p>
        <button className="study-test" onClick={() => setStarted(true)}><Icon name="check" size={18} />{nl ? 'Start' : 'Start'}</button>
      </section>
    );
  }
  if (done) {
    return (
      <section className="atlas-quiz">
        <h3>{nl ? 'Klaar' : 'Done'}</h3>
        <p className="atlas-score">{score} / {questions.length}</p>
        <button className="study-test" onClick={restart}>{nl ? 'Opnieuw' : 'Again'}</button>
      </section>
    );
  }
  return (
    <section className="atlas-quiz">
      <h3>{nl ? 'Vraag' : 'Question'} {i + 1} / {questions.length}</h3>
      <p className="atlas-q">{q.kind === 'dot' ? (nl ? 'Welke term hoort bij de gemarkeerde stip?' : 'Which term belongs to the marked dot?') : q.kind === 'tap' ? (nl ? 'Tik op: ' : 'Tap on: ') + (q.target?.latin ?? '') : (nl ? 'Welk onderdeel is dit?' : 'Which structure is this?')}</p>
      <div className="atlas-figure small" style={{ height: w }}>
        <img src={img.url} alt="" draggable={false} />
        {q.kind === 'dot' && q.target && <i className="atlas-dot hot" style={px(q.target)} />}
        {q.kind === 'tap' && points.map((p) => (
          <button key={p.key} className={'atlas-dot tap' + (picked !== null && p.key === q.answer ? ' good' : picked === p.key && p.key !== q.answer ? ' bad' : '')} style={px(p)} onClick={() => answer(p.key)} aria-label="spot" />
        ))}
      </div>
      {q.kind !== 'tap' && (
        <div className="atlas-options">
          {q.options.map((o) => <button key={o} lang="la" className={picked === null ? '' : o === q.answer ? 'good' : o === picked ? 'bad' : 'dim'} onClick={() => answer(o)}>{o}</button>)}
        </div>
      )}
      {picked !== null && (
        <div className="atlas-fb">
          <span>{picked === q.answer ? (nl ? 'Goed!' : 'Correct!') : (nl ? 'Het juiste antwoord: ' : 'Correct answer: ') + (q.kind === 'tap' ? q.target?.latin : q.answer)}</span>
          <button className="chip on" onClick={next}>{i + 1 >= questions.length ? (nl ? 'Uitslag' : 'Result') : (nl ? 'Volgende' : 'Next')}</button>
        </div>
      )}
    </section>
  );
}

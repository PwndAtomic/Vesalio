// Anatomy Standard source in the Atlas tab (private study, CC BY-NC 4.0): pages, pictures with and without names (tap to cross-fade), term lists and quizzes.
// The data comes from data-as/pages.json (made by scripts/anatomystandard-import.mjs) and the pictures from data-as/img/.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Lang } from '../i18n';
import { Icon } from './States';
import { asProblem } from './asData';
import { loadAS, shortName } from './asData';
import { ASQuiz2 } from './ASQuiz';
import '../atlas2.css';

interface ASFigure { kind: 'markup' | 'views' | 'single'; a: string; b: string | null; alt: string; cap: string }
interface ASBlock { t: 'h1' | 'h2' | 'p'; x: string }
interface ASTerm { la: string; en: string }
interface ASPage { id: string; url: string; title: string; section: string; group: string; blocks: ASBlock[]; figures: ASFigure[]; terms: ASTerm[] }
interface ASData { source: string; site: string; license: string; licenseUrl: string; date: string; pages: ASPage[] }

let loading: Promise<ASData | null> | null = null;
const loadData = (): Promise<ASData | null> => (loading ??= (loadAS() as Promise<ASData | null>));
const pretty = (s: string): string => { const t = s.replace(/-/g, ' ').trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export function AnatomyStandard({ lang, onClose, switcher }: { lang: Lang; onClose: () => void; switcher: ReactNode }) {
  const nl = lang === 'nl';
  const [data, setData] = useState<ASData | null | 'loading'>('loading');
  const [query, setQuery] = useState('');
  const [section, setSection] = useState('all');
  const [limit, setLimit] = useState(80);
  const [openId, setOpenId] = useState<string | null>(null);
  useEffect(() => { void loadData().then(setData); }, []);

  const pages = data && data !== 'loading' ? data.pages : [];
  const sections = useMemo(() => [...new Set(pages.map((p) => p.group ? `${p.section}/${p.group}` : p.section))].sort(), [pages]);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pages.filter((p) => (section === 'all' || (p.group ? `${p.section}/${p.group}` : p.section) === section)
      && (!q || (p.title + ' ' + ((p as { orig?: string }).orig ?? '')).toLowerCase().includes(q) || p.terms.some((t) => t.la.toLowerCase().includes(q) || t.en.toLowerCase().includes(q))))
      .sort((a, b) => (a.section + a.group + a.title < b.section + b.group + b.title ? -1 : 1));
  }, [pages, query, section]);
  const idx = openId ? list.findIndex((p) => p.id === openId) : -1;
  const open = openId ? pages.find((p) => p.id === openId) ?? null : null;
  const allTerms = useMemo(() => pages.flatMap((p) => p.terms), [pages]);

  if (open && data && data !== 'loading') {
    return (
      <div className="atlas">
        <ASPageView key={open.id} lang={lang} p={open} meta={data} allTerms={allTerms} onBack={() => setOpenId(null)}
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
      {data === 'loading' && <div className="atlas-empty"><span className="spinner" /></div>}
      {data === null && <div className="atlas-empty">{nl ? 'De Anatomy Standard-pagina’s konden niet worden geladen.' : 'The Anatomy Standard pages could not be loaded.'}{asProblem() && <small style={{ display: 'block', marginTop: 8, opacity: 0.7 }}>{asProblem()}</small>}</div>}
      {data && data !== 'loading' && (
        <>
          <div className="atlas-search"><Icon name="search" size={18} /><input value={query} onChange={(e) => { setQuery(e.target.value); setLimit(80); }} placeholder={nl ? 'Zoek een pagina of term' : 'Search a page or term'} inputMode="search" /></div>
          <div className="atlas-chips">
            <button className={'chip' + (section === 'all' ? ' on' : '')} onClick={() => setSection('all')}>{nl ? 'Alles' : 'All'} ({pages.length})</button>
            {sections.map((s) => <button key={s} className={'chip' + (section === s ? ' on' : '')} onClick={() => { setSection(s); setLimit(80); }}>{s.split('/').map(pretty).slice(-1)[0]}</button>)}
          </div>
          <ul className="atlas-list">
            {list.slice(0, limit).map((p) => (
              <li key={p.id}>
                <button onClick={() => setOpenId(p.id)}>
                  {(p as { thumb?: string }).thumb ? <img className="atlas-thumb" src={(p as { thumb?: string }).thumb} alt="" loading="lazy" draggable={false} /> : <i className="atlas-thumb dot" />}<span className="atlas-li-text"><strong>{shortName(p.title)}</strong><span>{[pretty(p.section), p.group ? pretty(p.group) : ''].filter(Boolean).join(' › ')}</span></span>
                  <em>{p.figures.length} ▣ · {p.terms.length}</em>
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="atlas-empty">{nl ? 'Niets gevonden.' : 'Nothing found.'}</li>}
            {list.length > limit && <li><button className="atlas-more" onClick={() => setLimit((n) => n + 120)}>{nl ? 'Toon meer' : 'Show more'} ({list.length - limit})</button></li>}
          </ul>
        </>
      )}
    </div>
  );
}

import { createPortal } from 'react-dom';

function ASFigureView({ f, lang }: { f: ASFigure; lang: Lang }) {
  const nl = lang === 'nl';
  const [alt, setAlt] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [lz, setLz] = useState(1);
  const toggle = f.kind !== 'single' && !!f.b;
  return (
    <figure className="as-fig">
      <div className="as-img" onClick={() => toggle && setAlt((v) => !v)} role={toggle ? 'button' : undefined}>
        <img className="as-a" src={f.a} alt={f.alt} draggable={false} loading="lazy" />
        {toggle && f.b && <img className={'as-b' + (alt ? ' on' : '')} src={f.b} alt="" draggable={false} loading="lazy" />}
        <span className="as-hint">{toggle ? (f.kind === 'markup' ? (alt ? (nl ? 'Tik: namen verbergen' : 'Tap: hide names') : (nl ? 'Tik: namen tonen' : 'Tap: show names')) : (nl ? 'Tik: andere kant' : 'Tap: other side')) : ''}</span>
        <button className="as-zoom" onClick={(e) => { e.stopPropagation(); setZoom(true); }} aria-label={nl ? 'Vergroten' : 'Enlarge'}>⤢</button>
      </div>
      {f.cap && <figcaption>{f.cap}</figcaption>}
      {zoom && createPortal(
        <div className="as-lightbox">
          <button className="atlas-x" onClick={() => setZoom(false)} aria-label={nl ? 'Sluiten' : 'Close'}><Icon name="close" size={18} /></button>
          <div className="as-lz"><button onClick={() => setLz((v) => Math.max(1, +(v - 0.5).toFixed(1)))} aria-label="-">−</button><button onClick={() => setLz((v) => Math.min(4, +(v + 0.5).toFixed(1)))} aria-label="+">+</button></div>
          <div className="as-lightbox-scroll" onClick={() => toggle && setAlt((v) => !v)}>
            <div className="as-lightbox-inner" style={{ width: (lz * 100) + 'vw', ['--lzs' as string]: lz }}><img className="as-a" src={f.a} alt={f.alt} draggable={false} />{toggle && f.b && <img className={'as-b' + (alt ? ' on' : '')} src={f.b} alt="" draggable={false} />}</div>
          </div>
        </div>,
        document.body)}
    </figure>
  );
}

function ASPageView({ lang, p, meta, allTerms, onBack, onPrev, onNext }: { lang: Lang; p: ASPage; meta: ASData; allTerms: ASTerm[]; onBack: () => void; onPrev: (() => void) | null; onNext: (() => void) | null }) {
  const nl = lang === 'nl';
  const [hideEn, setHideEn] = useState(false);
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const firstH2 = p.blocks.findIndex((b) => b.t === 'h2');
  const intro = (firstH2 < 0 ? p.blocks : p.blocks.slice(0, firstH2)).filter((b) => !(b.t === 'h1' && b.x === p.title));
  const rest = firstH2 < 0 ? [] : p.blocks.slice(firstH2);
  const markupFigs = p.figures.filter((f) => f.kind === 'markup');
  return (
    <article className="atlas-page">
      <header className="atlas-top">
        <button className="atlas-x" onClick={onBack} aria-label={nl ? 'Terug' : 'Back'}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 5-7 7 7 7" /></svg></button>
        <span className="atlas-top-title">{p.title}</span>
        <span className="atlas-nav">
          <button disabled={!onPrev} onClick={() => onPrev?.()} aria-label="prev"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg></button>
          <button disabled={!onNext} onClick={() => onNext?.()} aria-label="next"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></button>
        </span>
      </header>
      <div className="atlas-scroll">
        <h2>{p.title}</h2>
        <p className="atlas-sub small">{[pretty(p.section), p.group ? pretty(p.group) : ''].filter(Boolean).join(' › ')}</p>
        {intro.map((b, i) => (b.t === 'p' ? <p key={i} className="atlas-desc">{b.x}</p> : <h3 key={i} className="as-h">{b.x}</h3>))}
        {p.figures.map((f, i) => <ASFigureView key={i} f={f} lang={lang} />)}
        {rest.map((b, i) => (b.t === 'p' ? <p key={i} className="atlas-desc">{b.x}</p> : <h3 key={i} className="as-h">{b.x}</h3>))}

        {p.terms.length > 0 && (
          <section className="atlas-terms">
            <h3>{nl ? 'Termen' : 'Terms'} ({p.terms.length})</h3>
            <label className="as-switch"><input type="checkbox" checked={hideEn} onChange={(e) => { setHideEn(e.target.checked); setShown({}); }} />{nl ? 'Verberg de vertaling (tik om te tonen)' : 'Hide the translation (tap to show)'}</label>
            <ol>
              {p.terms.map((t) => (
                <li key={t.la}><button onClick={() => setShown((s) => ({ ...s, [t.la]: !s[t.la] }))}>
                  <strong lang="la">{t.la}</strong>{t.en && (!hideEn || shown[t.la]) && <span>{t.en}</span>}
                </button></li>
              ))}
            </ol>
          </section>
        )}

        <ASQuiz2 key={p.id} lang={lang} p={p} allTerms={allTerms} markupFigs={markupFigs} />

        <p className="as-credit">
          {nl ? 'Bron: ' : 'Source: '}<a href={p.url} target="_blank" rel="noreferrer">Anatomy Standard</a> · <a href={meta.licenseUrl} target="_blank" rel="noreferrer">{meta.license}</a> · {nl ? 'alleen voor privestudie, niet commercieel; afbeeldingen met het logo van de maker.' : 'for private study only, non-commercial; pictures keep the maker’s logo.'}
        </p>
      </div>
    </article>
  );
}

interface TQ { prompt: string; answer: string; options: string[]; la: boolean }

export function ASQuiz({ lang, p, allTerms, markupFigs }: { lang: Lang; p: ASPage; allTerms: ASTerm[]; markupFigs: ASFigure[] }) {
  const nl = lang === 'nl';
  const [mode, setMode] = useState<'menu' | 'terms' | 'pictures'>('menu');
  const [round, setRound] = useState(0);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [reveal, setReveal] = useState(false);

  const questions = useMemo<TQ[]>(() => {
    const usable = p.terms.filter((t) => t.la && t.en && t.la !== t.en);
    if (usable.length < 2) return [];
    const pool = shuffle(allTerms.filter((t) => t.la && t.en && !usable.some((u) => u.la === t.la)));
    return shuffle(usable).slice(0, 10).map((t, n): TQ => {
      const la = n % 2 === 0;
      const same = shuffle(usable.filter((u) => u.la !== t.la));
      const others = [...same, ...pool].slice(0, 3);
      const options = shuffle([la ? t.en : t.la, ...others.map((o) => (la ? o.en : o.la))]).filter((v, k, a) => a.indexOf(v) === k);
      return { prompt: la ? t.la : t.en, answer: la ? t.en : t.la, options, la: !la };
    });
  }, [p, allTerms, round]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = (m: 'menu' | 'terms' | 'pictures'): void => { setMode(m); setRound((n) => n + 1); setI(0); setPicked(null); setScore(0); setReveal(false); };
  if (questions.length === 0 && markupFigs.length === 0) return null;

  if (mode === 'menu') {
    return (
      <section className="atlas-quiz">
        <h3>{nl ? 'Test jezelf' : 'Test yourself'}</h3>
        <div className="as-quiz-menu">
          {questions.length > 0 && <button className="study-test" onClick={() => reset('terms')}><Icon name="check" size={18} />{nl ? `Termen (${questions.length} vragen)` : `Terms (${questions.length} questions)`}</button>}
          {markupFigs.length > 0 && <button className="study-test alt" onClick={() => reset('pictures')}><Icon name="box" size={18} />{nl ? `Afbeeldingen zonder namen (${markupFigs.length})` : `Pictures without names (${markupFigs.length})`}</button>}
        </div>
      </section>
    );
  }
  if (mode === 'terms') {
    if (i >= questions.length) {
      return (<section className="atlas-quiz"><h3>{nl ? 'Klaar' : 'Done'}</h3><p className="atlas-score">{score} / {questions.length}</p><button className="study-test" onClick={() => reset('terms')}>{nl ? 'Opnieuw' : 'Again'}</button><button className="chip" onClick={() => reset('menu')}>{nl ? 'Terug' : 'Back'}</button></section>);
    }
    const q = questions[i];
    return (
      <section className="atlas-quiz">
        <h3>{nl ? 'Vraag' : 'Question'} {i + 1} / {questions.length}</h3>
        <p className="atlas-q" lang={q.la ? 'en' : 'la'}>{q.prompt}</p>
        <div className="atlas-options">
          {q.options.map((o) => <button key={o} lang={q.la ? 'la' : 'en'} className={picked === null ? '' : o === q.answer ? 'good' : o === picked ? 'bad' : 'dim'} onClick={() => { if (picked === null) { setPicked(o); if (o === q.answer) setScore((n) => n + 1); } }}>{o}</button>)}
        </div>
        {picked !== null && (
          <div className="atlas-fb"><span>{picked === q.answer ? (nl ? 'Goed!' : 'Correct!') : (nl ? 'Het juiste antwoord: ' : 'Correct answer: ') + q.answer}</span>
            <button className="chip on" onClick={() => { setPicked(null); setI((n) => n + 1); }}>{i + 1 >= questions.length ? (nl ? 'Uitslag' : 'Result') : (nl ? 'Volgende' : 'Next')}</button></div>
        )}
      </section>
    );
  }
  if (i >= markupFigs.length) {
    return (<section className="atlas-quiz"><h3>{nl ? 'Klaar' : 'Done'}</h3><p className="atlas-score">{score} / {markupFigs.length}</p><button className="study-test" onClick={() => reset('pictures')}>{nl ? 'Opnieuw' : 'Again'}</button><button className="chip" onClick={() => reset('menu')}>{nl ? 'Terug' : 'Back'}</button></section>);
  }
  const f = markupFigs[i];
  return (
    <section className="atlas-quiz">
      <h3>{nl ? 'Afbeelding' : 'Picture'} {i + 1} / {markupFigs.length}</h3>
      <p className="atlas-q">{nl ? 'Noem in gedachten alle onderdelen, en controleer dan.' : 'Name every part in your head, then check.'}</p>
      <div className="as-img">
        <img className="as-a" src={f.a} alt="" draggable={false} />
        {f.b && <img className={'as-b' + (reveal ? ' on' : '')} src={f.b} alt="" draggable={false} />}
      </div>
      {!reveal ? <button className="study-test" onClick={() => setReveal(true)}>{nl ? 'Toon de namen' : 'Show the names'}</button> : (
        <div className="atlas-fb"><span>{nl ? 'Wist je alles?' : 'Did you know them all?'}</span>
          <span><button className="chip" onClick={() => { setReveal(false); setI((n) => n + 1); }}>{nl ? 'Nog niet' : 'Not yet'}</button> <button className="chip on" onClick={() => { setScore((n) => n + 1); setReveal(false); setI((n) => n + 1); }}>{nl ? 'Ja' : 'Yes'}</button></span></div>
      )}
    </section>
  );
}

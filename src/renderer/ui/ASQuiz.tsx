// Quizzes at the end of an Anatomy Standard page: names for numbers on the picture (made from the labels of the SVG), term translation and a self-check with pictures.
import { useEffect, useMemo, useState } from 'react';
import type { Lang } from '../i18n';
import { Icon } from './States';

interface ASFigure { kind: 'markup' | 'views' | 'single'; a: string; b: string | null; alt: string; cap: string; labels?: string[] }
interface ASTerm { la: string; en: string }
interface ASPage { id: string; terms: ASTerm[] }
const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

interface TQ { prompt: string; answer: string; options: string[]; la: boolean }
interface NQ { n: number; answer: string; options: string[] }
interface Loaded { svg: string; qs: NQ[] }

export function ASQuiz2({ lang, p, allTerms, markupFigs }: { lang: Lang; p: ASPage; allTerms: ASTerm[]; markupFigs: ASFigure[] }) {
  const nl = lang === 'nl';
  const [mode, setMode] = useState<'menu' | 'terms' | 'numbers' | 'pictures'>('menu');
  const [round, setRound] = useState(0);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [reveal, setReveal] = useState(false);
  const [fi, setFi] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | 'loading' | 'none'>('loading');
  const pool = useMemo(() => shuffle(allTerms.map((t) => t.la)), [allTerms]);

  const questions = useMemo<TQ[]>(() => {
    const usable = p.terms.filter((t) => t.la && t.en && t.la !== t.en);
    if (usable.length < 2) return [];
    const others = shuffle(allTerms.filter((t) => t.la && t.en && !usable.some((u) => u.la === t.la)));
    return shuffle(usable).slice(0, 10).map((t, n): TQ => {
      const la = n % 2 === 0;
      const same = shuffle(usable.filter((u) => u.la !== t.la));
      const rest = [...same, ...others].slice(0, 3);
      const options = shuffle([la ? t.en : t.la, ...rest.map((o) => (la ? o.en : o.la))]).filter((v, k, a) => a.indexOf(v) === k);
      return { prompt: la ? t.la : t.en, answer: la ? t.en : t.la, options, la: !la };
    });
  }, [p, allTerms, round]); // eslint-disable-line react-hooks/exhaustive-deps

  const numberFigs = markupFigs.filter((f) => (f.labels?.length ?? 0) >= 2 && f.b);

  // number quiz: the labels of the picture are replaced by numbers; you choose the right term for every number
  useEffect(() => {
    if (mode !== 'numbers') return;
    let alive = true;
    setLoaded('loading'); setI(0); setPicked(null); setScore(0);
    const f = numberFigs[fi];
    if (!f || !f.b) { setLoaded('none'); return; }
    fetch(f.b).then((r) => r.text()).then((txt) => {
      if (!alive) return;
      const doc = new DOMParser().parseFromString(txt, 'image/svg+xml');
      const els = [...doc.querySelectorAll('text')].map((el) => ({ el, label: (el.textContent ?? '').replace(/\s+/g, ' ').trim() })).filter((x) => x.label.length >= 3 && !/^[\d\s.,]+$/.test(x.label));
      const chosen = shuffle(els).slice(0, 6);
      if (chosen.length < 2) { setLoaded('none'); return; }
      const used = new Set(chosen.map((x) => x.label));
      chosen.forEach((x, n) => {
        while (x.el.firstChild) x.el.removeChild(x.el.firstChild);
        x.el.textContent = String(n + 1);
        x.el.removeAttribute('textLength'); x.el.removeAttribute('lengthAdjust');
        x.el.setAttribute('style', 'font-style:normal;font-weight:700;fill:#c0281f;paint-order:stroke;stroke:#fff;stroke-width:3px');
      });
      const spare = shuffle([...new Set([...els.map((e) => e.label).filter((l) => !used.has(l)), ...pool.filter((l) => !used.has(l))])]);
      const qs = chosen.map((x, n): NQ => ({ n: n + 1, answer: x.label, options: shuffle([x.label, ...spare.slice(n * 3, n * 3 + 3).length === 3 ? spare.slice(n * 3, n * 3 + 3) : spare.slice(0, 3)]) }));
      const ser = new XMLSerializer().serializeToString(doc.documentElement);
      setLoaded({ svg: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ser), qs });
    }).catch(() => { if (alive) setLoaded('none'); });
    return () => { alive = false; };
  }, [mode, fi, round]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = (m: 'menu' | 'terms' | 'numbers' | 'pictures'): void => { setMode(m); setRound((n) => n + 1); setI(0); setPicked(null); setScore(0); setReveal(false); setFi(0); };
  if (questions.length === 0 && markupFigs.length === 0) return null;

  if (mode === 'menu') {
    return (
      <section className="atlas-quiz">
        <h3>{nl ? 'Test jezelf' : 'Test yourself'}</h3>
        <div className="as-quiz-menu">
          {numberFigs.length > 0 && <button className="study-test" onClick={() => reset('numbers')}><Icon name="check" size={18} />{nl ? `Namen bij nummers (${numberFigs.length} afbeeldingen)` : `Names for numbers (${numberFigs.length} pictures)`}</button>}
          {questions.length > 0 && <button className="study-test alt" onClick={() => reset('terms')}><Icon name="check" size={18} />{nl ? `Termen vertalen (${questions.length} vragen)` : `Translate terms (${questions.length} questions)`}</button>}
          {markupFigs.length > 0 && <button className="study-test alt" onClick={() => reset('pictures')}><Icon name="box" size={18} />{nl ? `Afbeeldingen zonder namen (${markupFigs.length})` : `Pictures without names (${markupFigs.length})`}</button>}
        </div>
      </section>
    );
  }

  const back = <button className="chip" onClick={() => reset('menu')}>{nl ? 'Terug' : 'Back'}</button>;

  if (mode === 'numbers') {
    if (loaded === 'loading') return <section className="atlas-quiz"><h3>{nl ? 'Even laden' : 'Loading'}</h3><div className="atlas-empty"><span className="spinner" /></div></section>;
    if (loaded === 'none') return <section className="atlas-quiz"><p className="muted small">{nl ? 'Deze afbeelding kan niet als nummerquiz.' : 'This picture cannot be used as a number quiz.'}</p>{back}</section>;
    const f = numberFigs[fi];
    const done = i >= loaded.qs.length;
    const q = loaded.qs[Math.min(i, loaded.qs.length - 1)];
    return (
      <section className="atlas-quiz">
        <h3>{nl ? 'Afbeelding' : 'Picture'} {fi + 1} / {numberFigs.length}</h3>
        <div className="as-img">
          <img className="as-a" src={f.a} alt="" draggable={false} />
          <img className="as-b on" src={loaded.svg} alt="" draggable={false} />
        </div>
        {!done ? (
          <>
            <p className="atlas-q">{nl ? `Welke term is nummer ${q.n}?` : `Which term is number ${q.n}?`}</p>
            <div className="atlas-options">
              {q.options.map((o) => <button key={o} lang="la" className={picked === null ? '' : o === q.answer ? 'good' : o === picked ? 'bad' : 'dim'} onClick={() => { if (picked === null) { setPicked(o); if (o === q.answer) setScore((n) => n + 1); } }}>{o}</button>)}
            </div>
            {picked !== null && (
              <div className="atlas-fb"><span>{picked === q.answer ? (nl ? 'Goed!' : 'Correct!') : (nl ? 'Het juiste antwoord: ' : 'Correct answer: ') + q.answer}</span>
                <button className="chip on" onClick={() => { setPicked(null); setI((n) => n + 1); }}>{i + 1 >= loaded.qs.length ? (nl ? 'Uitslag' : 'Result') : (nl ? 'Volgende' : 'Next')}</button></div>
            )}
          </>
        ) : (
          <>
            <p className="atlas-score">{score} / {loaded.qs.length}</p>
            <div className="as-quiz-menu">
              {fi + 1 < numberFigs.length && <button className="study-test" onClick={() => setFi((n) => n + 1)}>{nl ? 'Volgende afbeelding' : 'Next picture'}</button>}
              <button className="study-test alt" onClick={() => setRound((n) => n + 1)}>{nl ? 'Opnieuw met andere nummers' : 'Again with other numbers'}</button>
              {back}
            </div>
          </>
        )}
      </section>
    );
  }

  if (mode === 'terms') {
    if (i >= questions.length) {
      return (<section className="atlas-quiz"><h3>{nl ? 'Klaar' : 'Done'}</h3><p className="atlas-score">{score} / {questions.length}</p><button className="study-test" onClick={() => reset('terms')}>{nl ? 'Opnieuw' : 'Again'}</button>{back}</section>);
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
    return (<section className="atlas-quiz"><h3>{nl ? 'Klaar' : 'Done'}</h3><p className="atlas-score">{score} / {markupFigs.length}</p><button className="study-test" onClick={() => reset('pictures')}>{nl ? 'Opnieuw' : 'Again'}</button>{back}</section>);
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

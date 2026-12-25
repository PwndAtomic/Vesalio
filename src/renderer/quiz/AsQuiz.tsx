// Quiz made from the Anatomy Standard term lists (Latin <-> English), by body part. Not saved: it is practice, not progress.
import { useEffect, useMemo, useState } from 'react';
import type { AnatomyStandardData } from '../../shared/types';
import { BODY_PARTS } from '../../shared/bodyParts';
import { buildAsQuestions, countsPerPart, flattenTerms, type AsMode, type AsQuestion } from '../../shared/asQuiz';
import type { Lang } from '../i18n';
import { mulberry32 } from './generate';

interface Props { lang: Lang; data: AnatomyStandardData | null }

export function AsQuiz({ lang, data }: Props) {
  const L = (nl: string, en: string): string => (lang === 'nl' ? nl : en);
  const all = useMemo(() => flattenTerms(data), [data]);
  const counts = useMemo(() => countsPerPart(all), [all]);
  const [part, setPart] = useState('all');
  const [mode, setMode] = useState<AsMode>('mixed');
  const [count, setCount] = useState<number | 'all'>(10);
  const [qs, setQs] = useState<AsQuestion[] | null>(null);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState<AsQuestion[]>([]);

  const q = qs ? qs[i] : undefined;
  const finished = qs !== null && i >= qs.length;

  const start = (): void => {
    const made = buildAsQuestions(all, { bodyPart: part, mode, count }, mulberry32((Date.now() ^ (Math.random() * 1e9)) >>> 0));
    setQs(made); setI(0); setPicked(null); setScore(0); setMissed([]);
  };
  const choose = (idx: number): void => {
    if (!q || picked !== null) return;
    setPicked(idx);
    if (idx === q.correctIndex) setScore((s) => s + 1); else setMissed((m) => [...m, q]);
  };
  const next = (): void => { setPicked(null); setI((n) => n + 1); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!q || e.target instanceof HTMLSelectElement) return;
      if (picked === null && /^[1-4]$/.test(e.key)) choose(Number(e.key) - 1);
      else if (picked !== null && e.key === 'Enter') { e.preventDefault(); next(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!data || all.length === 0) {
    return <div className="as-quiz"><p className="muted">{L('Er zijn nog geen Anatomy Standard-gegevens. Ze worden bij het bouwen van de app eenmalig opgehaald (internet nodig). Bouw de app opnieuw met BUILD_INSTALLER.bat.', 'There is no Anatomy Standard data yet. It is downloaded once when the app is built (internet needed). Build the app again with BUILD_INSTALLER.bat.')}</p></div>;
  }

  if (!qs) {
    const parts = BODY_PARTS.filter((p) => (counts[p.id] ?? 0) > 0);
    const pool = part === 'all' ? all.length : counts[part] ?? 0;
    return (
      <div className="as-quiz">
        <p className="muted small">{L('Vragen uit de termenlijsten van Anatomy Standard, per lichaamsdeel. Het resultaat wordt niet opgeslagen.', 'Questions from the Anatomy Standard term lists, by body part. The result is not saved.')}</p>
        <label className="form-col">{L('Lichaamsdeel', 'Body part')}
          <select value={part} onChange={(e) => setPart(e.target.value)}>
            <option value="all">{L('Alles', 'All')} ({all.length})</option>
            {parts.map((p) => <option key={p.id} value={p.id}>{lang === 'nl' ? p.dutch : p.english} · {p.latin} ({counts[p.id]})</option>)}
            {(counts['other'] ?? 0) > 0 && <option value="other">{L('Overig', 'Other')} ({counts['other']})</option>}
          </select>
        </label>
        <div className="form-col">{L('Vraagtype', 'Question type')}
          <div className="part-chips">
            {([['mixed', L('Gemengd', 'Mixed')], ['latin-english', L('Latijn → naam', 'Latin → name')], ['english-latin', L('Naam → Latijn', 'Name → Latin')]] as [AsMode, string][]).map(([v, label]) => (
              <button key={v} className={'chip' + (mode === v ? ' on' : '')} aria-pressed={mode === v} onClick={() => setMode(v)}>{label}</button>
            ))}
          </div>
        </div>
        <div className="form-col">{L('Aantal vragen', 'Number of questions')}
          <div className="part-chips">
            {([10, 20, 'all'] as (number | 'all')[]).map((c) => <button key={String(c)} className={'chip' + (count === c ? ' on' : '')} aria-pressed={count === c} onClick={() => setCount(c)}>{c === 'all' ? L('Alle', 'All') : c}</button>)}
          </div>
        </div>
        <button className="primary" disabled={pool < 2} onClick={start}>{L('Start', 'Start')} ({Math.min(pool, count === 'all' ? pool : count)})</button>
        <p className="muted small">{data.source.attribution}</p>
      </div>
    );
  }

  if (finished) {
    return (
      <div className="as-quiz">
        <h3>{score} / {qs.length}</h3>
        {missed.length > 0 && <><h4>{L('Fout beantwoord', 'Missed')}</h4><ul className="plain-list">{missed.map((m) => <li key={m.entry.latin}><span lang="la">{m.entry.latin}</span> – {m.entry.english}</li>)}</ul></>}
        <div className="btn-row"><button className="primary" onClick={start}>{L('Opnieuw', 'Again')}</button><button className="chip" onClick={() => setQs(null)}>{L('Andere instelling', 'Change setup')}</button></div>
      </div>
    );
  }

  if (!q) return null;
  return (
    <div className="as-quiz">
      <div className="muted small">{i + 1} / {qs.length} · {L('Score', 'Score')} {score}</div>
      <div className="prompt-name" lang={q.promptIsLatin ? 'la' : lang}>{q.prompt}</div>
      <p className="muted small">{q.promptIsLatin ? L('Wat is de naam?', 'What is the name?') : L('Wat is de Latijnse naam?', 'What is the Latin name?')}</p>
      <div className="as-options">
        {q.options.map((o, idx) => {
          const state = picked === null ? '' : idx === q.correctIndex ? ' good' : idx === picked ? ' bad' : ' dim';
          return <button key={o} className={'as-opt' + state} disabled={picked !== null} onClick={() => choose(idx)} lang={q.promptIsLatin ? lang : 'la'}><kbd>{idx + 1}</kbd> {o}</button>;
        })}
      </div>
      {picked !== null && (
        <div className="as-feedback" role="status">
          <strong>{picked === q.correctIndex ? L('Goed!', 'Correct!') : L('Fout', 'Wrong')}</strong> <span lang="la">{q.entry.latin}</span> – {q.entry.english}
          <div className="muted small">{q.entry.page}{q.entry.caption ? ` · ${q.entry.caption}` : ''}</div>
          <button className="primary" onClick={next}>{i + 1 >= qs.length ? L('Resultaat', 'Result') : L('Volgende', 'Next')}</button>
        </div>
      )}
    </div>
  );
}

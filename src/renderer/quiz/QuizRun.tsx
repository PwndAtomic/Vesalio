// One running quiz: question card, hints, "I don't know", timer, feedback animations and the 3D highlighting.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActiveSnapshot } from '../../shared/quizModel';
import { t, type Key, type Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import { play } from '../sound';
import { Icon } from '../ui/States';
import { promptName } from './names';
import type { Feedback, QuizSession } from './session';
import { MAX_HINTS } from './session';
import { ExplainCard } from './ExplainCard';

interface Props {
  lang: Lang; engine: ViewerEngine; session: QuizSession;
  onProgress: (snap: ActiveSnapshot | null) => void; onFinish: () => void; onQuit: () => void;
  /** Practical exam: nothing tells right from wrong until the result; the next question comes by itself. */
  exam?: boolean;
}

const ATTR_KEY: Record<string, Key> = { origin: 'qOrigin', insertion: 'qInsertion', action: 'qAction', innervation: 'qInnervation' };

export function QuizRun({ lang, engine, session, onProgress, onFinish, onQuit, exam }: Props) {
  const [, force] = useState(0);
  const rerender = () => force((n) => n + 1);
  const [fb, setFb] = useState<Feedback | null>(null);
  const [input, setInput] = useState('');
  const [hint, setHint] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [left, setLeft] = useState(1);
  const startRef = useRef(Date.now());
  const inputRef = useRef<HTMLInputElement>(null);
  const q = session.current;
  const s = session.currentStructure;
  const timed = session.settings.timed;
  const qIndex = session.index;

  const resolveVisuals = useCallback((f: Feedback, clickedId: string | null) => {
    const target = session.current?.structureId;
    if (!target || exam) return;
    play(f.status === 'correct' ? 'good' : 'bad');
    if (f.status === 'correct') engine.quizFeedback(target, 'good');
    else if (f.status === 'wrong') {
      // the wrong structure flashes red, then the right one is switched on, framed and stays green until the next question
      if (clickedId && clickedId !== target) engine.quizFeedback(clickedId, 'bad');
      window.setTimeout(() => engine.quizReveal(target), clickedId && clickedId !== target ? 650 : 0);
    }
  }, [engine, session, exam]);

  const handle = useCallback((f: Feedback, clickedId: string | null = null) => {
    setFb(f);
    if (f.status === 'retry') { play('bad'); setShake((n) => n + 1); setInput(''); window.setTimeout(() => inputRef.current?.focus(), 0); return; }
    if (f.status === 'wrong' && !exam) setShake((n) => n + 1);
    resolveVisuals(f, clickedId);
    onProgress(session.snapshot());
    rerender();
  }, [onProgress, resolveVisuals, session, exam]);

  // Show the question in 3D whenever it changes.
  useEffect(() => {
    const cur = session.current;
    if (!cur) return;
    setFb(null); setInput(''); setHint(null); setLeft(1);
    startRef.current = Date.now();
    if (cur.kind === 'click') {
      engine.quizShow({ region: session.settings.region });
      // Clicks on empty space are ignored; only a click on a structure is an answer.
      engine.setQuizClickHandler((id) => { if (!session.resolved && id) handle(session.submitClick(id, Date.now()), id); });
    } else {
      engine.quizShow({ highlight: cur.structureId });
      engine.setQuizClickHandler(null);
    }
    window.setTimeout(() => inputRef.current?.focus(), 50);
    return () => engine.setQuizClickHandler(null);
    // The question index identifies the question.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qIndex]);

  // Timed mode: countdown bar; running out of time reveals the answer and counts as missed.
  useEffect(() => {
    if (!timed || fb?.status === 'correct' || fb?.status === 'wrong' || session.resolved) return;
    const total = session.settings.seconds * 1000;
    const id = window.setInterval(() => {
      const remaining = total - (Date.now() - startRef.current);
      setLeft(Math.max(0, remaining / total));
      if (remaining <= 0 && !session.resolved) { window.clearInterval(id); handle(session.timeout(Date.now())); }
    }, 100);
    return () => window.clearInterval(id);
  }, [timed, qIndex, fb, session, handle]);

  const next = useCallback(() => {
    if (!session.resolved) return;
    if (session.next(Date.now())) { onProgress(session.snapshot()); rerender(); } else { onProgress(null); onFinish(); }
  }, [session, onProgress, onFinish]);

  useEffect(() => {
    if (!exam || !session.resolved) return;
    const id = window.setTimeout(() => next(), 400);
    return () => window.clearTimeout(id);
  }, [exam, session.resolved, qIndex, next]);

  useEffect(() => {
    // Enter goes on to the next question, but not while a button or a folded "More" row has the focus (Enter must keep working there).
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' && session.resolved && !(e.target as HTMLElement).closest('button, summary')) { e.preventDefault(); next(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, session]);

  if (!q || !s) return null;
  const resolved = session.resolved;
  const done = resolved && fb && (fb.status === 'correct' || fb.status === 'wrong');
  const lastRecord = session.records[session.records.length - 1];
  const outcomeKey: Key = lastRecord?.outcome === 'skipped' ? 'outSkipped' : lastRecord?.outcome === 'timeout' ? 'timeUp' : 'wrongMsg';
  const shown = promptName(s, session.settings.lang, lang);
  const synonyms = s.dutchSynonyms.filter((x) => x.toLowerCase() !== s.dutch.toLowerCase());
  const clickedStructure = lastRecord && lastRecord.kind === 'click' && lastRecord.given ? session.structureOf(lastRecord.given) : undefined;

  return (
    <div className="quiz-run">
      <div className="quiz-head">
        <span>{t(lang, 'questionWord')} {qIndex + 1} {t(lang, 'ofWord')} {session.total}</span>
        {exam ? <span className="quiz-score">{lang === 'nl' ? 'Examen' : 'Exam'}</span> : <span className="quiz-score"><Icon name="star" size={14} /> {t(lang, 'streakWord')} {session.streak} · {t(lang, 'pointsWord')} {session.records.reduce((a, r) => a + r.points, 0)}</span>}
      </div>
      <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={session.total} aria-valuenow={qIndex}><i style={{ width: `${(100 * qIndex) / session.total}%` }} /></div>
      {timed && <div className="timer" aria-hidden="true"><i style={{ transform: `scaleX(${left})` }} className={left < 0.25 ? 'low' : ''} /></div>}

      <div className={'question-card' + (!exam && shake ? ' shake' : '') + (!exam && fb?.status === 'correct' ? ' ok' : '') + (!exam && fb && fb.status !== 'correct' ? ' bad' : '')} key={qIndex + ':' + shake}>
        {q.kind === 'type' && <h3>{t(lang, 'typePrompt')}</h3>}
        {q.kind === 'click' && <><h3>{t(lang, 'clickPrompt')}</h3><div className="prompt-name" lang={session.settings.lang === 'dutch' ? 'nl' : 'la'}>{shown}</div></>}
        {q.kind === 'choice' && q.attr && <><h3>{t(lang, ATTR_KEY[q.attr])}</h3><div className="prompt-name">{shown}</div></>}

        {q.kind === 'type' && (
          <form className="type-form" onSubmit={(e) => { e.preventDefault(); if (!resolved && input.trim()) handle(session.submitType(input, Date.now())); }}>
            <input ref={inputRef} className="answer-input" value={input} disabled={resolved} onChange={(e) => setInput(e.target.value)} placeholder={t(lang, 'yourAnswerPh')} aria-label={t(lang, 'yourAnswerPh')} autoComplete="off" spellCheck={false} />
            <button className="primary" type="submit" disabled={resolved || !input.trim()}>{t(lang, 'checkBtn')}</button>
          </form>
        )}

        {q.kind === 'choice' && q.options && (
          <div className="choices" role="group">
            {q.options.map((o, i) => (
              <button key={i} className={'choice' + (resolved && i === q.correctIndex ? ' right' : '') + (resolved && lastRecord?.given === o && i !== q.correctIndex ? ' wrong' : '')} disabled={resolved}
                onClick={() => handle(session.submitChoice(i, Date.now()))}><kbd>{String.fromCharCode(65 + i)}</kbd> {o}</button>
            ))}
          </div>
        )}

        {hint && !resolved && <div className="hint-box" role="status"><strong>{t(lang, 'hintsWord')}:</strong> <code>{hint}</code></div>}
        {fb?.status === 'retry' && <div className="fb retry" role="alert">{t(lang, 'retryMsg')} · {fb.attemptsLeft} {t(lang, 'attemptsLeft')}</div>}

        {!resolved && (
          <div className="btn-row">
            {q.kind === 'type' && !exam && <button className="chip" disabled={session.hints >= MAX_HINTS} onClick={() => { const h = session.hint(); if (h) setHint(h.text); }}>{t(lang, 'hintBtn')} ({session.hints}/{MAX_HINTS})</button>}
            <button className="chip" onClick={() => handle(session.skip(Date.now()))}>{t(lang, 'dontKnow')}</button>
          </div>
        )}

        {exam && resolved && <div className="fb" role="status" aria-live="polite">{lang === 'nl' ? 'Antwoord vastgelegd' : 'Answer recorded'}</div>}

        {done && fb && !exam && (
          <div className={'fb ' + (fb.status === 'correct' ? 'good' : 'bad')} role="status" aria-live="polite">
            <div className="fb-title"><Icon name={fb.status === 'correct' ? 'check' : 'close'} size={18} /> {fb.status === 'correct' ? `${t(lang, 'correctMsg')} +${fb.points}` : t(lang, outcomeKey)}</div>
            {fb.check?.typo && <div className="sub">{t(lang, 'typoOk')}</div>}
            <div><span className="muted">{t(lang, 'answerWas')}:</span> <strong>{q.kind === 'choice' ? fb.correctAnswer : s.latin}</strong></div>
            {q.kind !== 'choice' && <div><span className="muted">{t(lang, 'preferredTerm')}:</span> <strong>{s.dutch}</strong></div>}
            {q.kind !== 'choice' && synonyms.length > 0 && <div><span className="muted">{t(lang, 'alsoAccepted')}:</span> {synonyms.join(', ')}</div>}
            {fb.status === 'wrong' && lastRecord && <ExplainCard lang={lang} record={lastRecord} target={s} clicked={clickedStructure} />}
            <button className="primary" autoFocus onClick={next}>{qIndex + 1 >= session.total ? t(lang, 'finishQ') : t(lang, 'nextQ')} ↵</button>
          </div>
        )}
      </div>

      <button className="chip quit" onClick={onQuit}>{t(lang, 'quitQuiz')}</button>
    </div>
  );
}

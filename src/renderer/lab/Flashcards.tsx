// Lab: spaced-repetition flashcards. The structure is highlighted in 3D (names hidden); you recall it, reveal the answer and grade yourself.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Bootstrap, Structure } from '../../shared/types';
import type { QuizData } from '../../shared/quizModel';
import { t, type Key, type Lang } from '../i18n';
import { mulberry32 } from '../quiz/generate';
import { play } from '../sound';
import type { ViewerEngine } from '../viewer/engine';
import { EmptyState, Icon } from '../ui/States';
import { GRADES, pickSession, review, summary, type Grade } from './srs';

interface Props {
  lang: Lang; boot: Bootstrap; engine: ViewerEngine; quiz: QuizData;
  updateQuiz: (fn: (d: QuizData) => QuizData, immediate: boolean) => void; onExit: () => void;
}

const GRADE_KEY: Record<Grade, Key> = { again: 'gradeAgain', hard: 'gradeHard', good: 'gradeGood', easy: 'gradeEasy' };

export function Flashcards({ lang, boot, engine, quiz, updateQuiz, onExit }: Props) {
  const byId = useMemo(() => new Map<string, Structure>(boot.layers.flatMap((l) => l.structures).map((s) => [s.id, s])), [boot]);
  const [ids, setIds] = useState<string[] | null>(null);
  const [queue, setQueue] = useState<string[]>([]);
  const [shown, setShown] = useState(false);
  const [started, setStarted] = useState(false);
  const [done, setDone] = useState(0);
  const requeued = useRef(new Set<string>());
  const now = Date.now();

  // Cards exist for structures that are present in the loaded 3D scene.
  useEffect(() => {
    let alive = true;
    (async () => {
      for (const l of boot.layers) if (l.status === 'ready' && l.structures.length > 0) { engine.setLayerVisible(l.id, true); await engine.ensureLayer(l.id); }
      if (alive) setIds([...engine.availableIds()].filter((id) => byId.has(id)).sort());
    })();
    return () => { alive = false; };
  }, [boot, engine, byId]);

  const sum = ids ? summary(quiz.srs, ids, now) : null;
  const current = started && queue.length > 0 ? byId.get(queue[0]) : undefined;

  useEffect(() => { if (current) { engine.quizShow({ highlight: current.id }); setShown(false); } }, [current, engine]);

  const start = () => {
    if (!ids) return;
    const q = pickSession(quiz.srs, ids, Date.now(), { newLimit: 10, maxTotal: 30 }, mulberry32((Date.now() ^ (Math.random() * 1e9)) >>> 0));
    requeued.current.clear(); setDone(0); setQueue(q); setStarted(true);
  };

  const grade = useCallback((g: Grade) => {
    if (!current) return;
    const t0 = Date.now();
    updateQuiz((d) => ({ ...d, srs: { ...d.srs, [current.id]: review(d.srs[current.id], g, t0) } }), false);
    play(g === 'again' ? 'bad' : 'good');
    engine.quizFeedback(current.id, g === 'again' ? 'bad' : 'good');
    setDone((n) => n + 1);
    setQueue((q) => {
      const rest = q.slice(1);
      if (g === 'again' && !requeued.current.has(current.id)) { requeued.current.add(current.id); rest.push(current.id); }
      return rest;
    });
  }, [current, engine, updateQuiz]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!current) return;
      if (!shown && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); setShown(true); play('select'); }
      else if (shown && e.key >= '1' && e.key <= '4') grade(GRADES[Number(e.key) - 1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, shown, grade]);

  const finished = started && queue.length === 0;

  return (
    <div className="quiz-panel">
      <div className="quiz-top"><h3 className="panel-title">{t(lang, 'flashTitle')} <span className="tag">{t(lang, 'labBadge')}</span></h3><button className="chip" onClick={onExit}><Icon name="close" size={14} /> {t(lang, 'flashBack')}</button></div>
      <p className="sub quiz-hint">{t(lang, 'quizModeHint')}</p>
      <div className="quiz-body">
        {!started && (
          <div className="quiz-setup">
            {!sum && <p className="muted">{t(lang, 'loadingLayers')}</p>}
            {sum && (
              <>
                <div className="stat-cards">
                  <div className="stat-card"><small>{t(lang, 'flashDue')}</small><b>{sum.due}</b></div>
                  <div className="stat-card"><small>{t(lang, 'flashNew')}</small><b>{sum.fresh}</b></div>
                  <div className="stat-card"><small>{t(lang, 'flashLearnedWord')}</small><b>{sum.learned}</b></div>
                </div>
                {sum.due + sum.fresh === 0 ? <EmptyState compact icon="alert" title={t(lang, 'flashNothing')} /> : <button className="primary start-btn" onClick={start}>{t(lang, 'flashStart')}</button>}
              </>
            )}
          </div>
        )}
        {current && (
          <div className="quiz-run">
            <div className="quiz-head"><span>{done + 1} / {done + queue.length}</span></div>
            <div className="question-card">
              <h3>{t(lang, 'flashQuestion')}</h3>
              {!shown ? <button className="primary" autoFocus onClick={() => { setShown(true); play('select'); }}>{t(lang, 'flashShow')} ␣</button> : (
                <>
                  <div className="prompt-name" lang="la">{current.latin}{current.side === 'midline' ? '' : ` (${t(lang, current.side)})`}</div>
                  <div><span className="muted">{t(lang, 'dutchName')}:</span> <strong>{current.dutch}</strong></div>
                  {current.dutchSynonyms.length > 0 && <div className="sub">{t(lang, 'synonyms')}: {current.dutchSynonyms.join(', ')}</div>}
                  <div className="sub">{current.category}</div>
                  <div className="btn-row grades">
                    {GRADES.map((g, k) => {
                      const next = review(quiz.srs[current.id], g, now);
                      return <button key={g} className={'chip grade-' + g} onClick={() => grade(g)}><kbd>{k + 1}</kbd> {t(lang, GRADE_KEY[g])}<small>{g === 'again' ? '10 min' : `${next.interval} d`}</small></button>;
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
        {finished && <EmptyState icon="check" title={t(lang, 'flashDone')} text={`${done}`}><button className="primary" onClick={() => { setStarted(false); }}>{t(lang, 'doneWord')}</button></EmptyState>}
      </div>
    </div>
  );
}

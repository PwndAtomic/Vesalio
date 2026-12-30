// Quiz side panel: setup, running quiz, review and statistics. Progress is saved through `updateQuiz` after every answer.
// Also: the practice round (what is due and weak, one tap) and the "Voortgang" tab. A finished session moves the spaced-repetition cards (quiz/practice.ts).
import { useMemo, useRef, useState } from 'react';
import type { Bootstrap, LayerId, Structure } from '../../shared/types';
import { addSession, defaultQuizSettings, resetScope, structureResults, type QuizData, type QuizSettings, type ResetScope, type SessionResult } from '../../shared/quizModel';
import { t, type Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';
import { Icon } from '../ui/States';
import { NameIndex } from './answerCheck';
import { generateQuiz, mulberry32 } from './generate';
import { QuizReview } from './QuizReview';
import { QuizRun } from './QuizRun';
import { QuizSetup } from './QuizSetup';
import { QuizStats } from './QuizStats';
import { QuizOverview } from './QuizOverview';
import { SetsPanel } from '../sets/SetsPanel';
import type { ExamConfig } from './exam';
import { PracticeRound } from './PracticeRound';
import { applyRecords, estimateMinutes, feedsSrs, pickPractice } from './practice';
import { QuizSession, type Lookup } from './session';

interface Props {
  lang: Lang; boot: Bootstrap; engine: ViewerEngine; quiz: QuizData;
  updateQuiz: (fn: (d: QuizData) => QuizData, immediate: boolean) => void;
  onExit: () => void; onToast: (m: string) => void;
}

type Phase = 'setup' | 'run' | 'review';
type Tab = 'quiz' | 'overview' | 'sets' | 'as' | 'stats';

const requeueOn = (): boolean => { try { return localStorage.getItem('osteo.quiz.requeue') !== '0'; } catch { return true; } };

export function QuizPanel({ lang, boot, engine, quiz, updateQuiz, onExit, onToast }: Props) {
  const structures = useMemo(() => boot.layers.flatMap((l) => l.structures), [boot]);
  const byId = useMemo(() => new Map<string, Structure>(structures.map((s) => [s.id, s])), [structures]);
  const nameIndex = useMemo(() => new NameIndex(structures), [structures]);
  const lookup: Lookup = useMemo(() => ({ structure: (id) => byId.get(id), names: (s) => nameIndex.nameSetFor(s) }), [byId, nameIndex]);

  const [tab, setTab] = useState<Tab>('quiz');
  const [phase, setPhase] = useState<Phase>('setup');
  const [settings, setSettings] = useState<QuizSettings>(quiz.lastSettings ?? defaultQuizSettings());
  const [result, setResult] = useState<SessionResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exam, setExam] = useState<ExamConfig | null>(null);
  const sessionRef = useRef<QuizSession | null>(null);

  // what the practice round would ask: stable within the hour, so the card does not change while it is looked at
  const practiceIds = useMemo(
    () => pickPractice({ structures, quiz, settings, now: Date.now(), rng: mulberry32(Math.floor(Date.now() / 3_600_000)) }),
    [structures, quiz, settings.layers, settings.difficulty], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const practiceMinutes = useMemo(() => estimateMinutes(practiceIds.length, quiz.sessions), [practiceIds, quiz.sessions]);

  const loadLayers = async (layers: LayerId[]) => {
    for (const l of layers) { engine.setLayerVisible(l, true); await engine.ensureLayer(l); }
  };

  const begin = async (s: QuizSettings, only?: Set<string>, examCfg?: ExamConfig) => {
    setBusy(true); setError(null);
    try {
      await loadLayers(s.layers);
      const questions = generateQuiz(s, structures, engine.availableIds(), structureResults(quiz.sessions, s.lang), mulberry32((Date.now() ^ (Math.random() * 1e9)) >>> 0), only);
      if (questions.length === 0) { setError(t(lang, 'noPoolText')); onToast(t(lang, 'noPoolText')); return; }
      const session = new QuizSession(s, questions, lookup, Date.now());
      session.requeueWrong = !!only && !examCfg && requeueOn(); // practice: a missed question comes back a few questions later
      session.examMode = !!examCfg;
      setExam(examCfg ?? null);
      sessionRef.current = session;
      updateQuiz((d) => ({ ...d, lastSettings: examCfg ? d.lastSettings : s, active: null }), true); // an exam never replaces the settings of the normal quiz
      setTab('quiz'); setPhase('run');
    } catch (e) {
      setError(String(e));
    } finally { setBusy(false); }
  };

  const resume = async () => {
    const a = quiz.active;
    if (!a) return;
    setBusy(true);
    try {
      await loadLayers(a.settings.layers);
      sessionRef.current = new QuizSession(a.settings, a.questions, lookup, Date.now(), a);
      setSettings(a.settings); setPhase('run');
    } finally { setBusy(false); }
  };

  const finish = () => {
    const sess = sessionRef.current;
    if (!sess) return;
    const now = Date.now();
    const res = sess.result(now, 'S' + now.toString(36));
    updateQuiz((d) => {
      const next = addSession(d, res);
      return feedsSrs() ? { ...next, srs: applyRecords(next.srs, res.records, now) } : next;
    }, true);
    sessionRef.current = null;
    setResult(res); setPhase('review');
    engine.quizShow({});
  };

  const quit = () => { sessionRef.current = null; setExam(null); setPhase('setup'); engine.quizShow({}); };

  const practise = (ids: string[], mode?: 'attr') => {
    const layers = [...new Set(ids.map((id) => byId.get(id)?.layer).filter((l): l is LayerId => !!l))];
    if (layers.length === 0) return;
    const types = mode === 'attr' ? { type: false, click: false, attributes: true } : { type: true, click: true, attributes: false };
    void begin({ ...settings, layers, region: 'all', difficulty: 'expert', count: 'all', weakSpots: false, types }, new Set(ids));
  };

  // a practical exam: a random pick of the structures, one highlighted at a time, typed answer, one try, time limit, no feedback until the result
  const startExam = (ids: string[], cfg: ExamConfig) => {
    const pool = ids.filter((id) => byId.has(id));
    const layers = [...new Set(pool.map((id) => byId.get(id)!.layer))];
    if (layers.length === 0) { onToast(t(lang, 'noPoolText')); return; }
    const rng = mulberry32((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    const pick = pool.map((id) => ({ id, r: rng() })).sort((a, b) => a.r - b.r).slice(0, cfg.count).map((x) => x.id);
    void begin({ ...settings, layers, region: 'all', difficulty: 'expert', count: 'all', weakSpots: false, timed: true, seconds: cfg.secondsPerStation, types: { type: true, click: false, attributes: false } }, new Set(pick), cfg);
  };

  const reset = (scope: ResetScope) => {
    updateQuiz((d) => resetScope(d, scope), true);
    if (scope.kind === 'all') { setSettings(defaultQuizSettings()); setResult(null); setPhase('setup'); sessionRef.current = null; }
    onToast(t(lang, 'clearedWord'));
  };

  const tabBtn = (id: Tab, label: string) => (
    <button role="tab" aria-selected={tab === id} className={tab === id ? 'selected' : ''} onClick={() => setTab(id)}>{label}</button>
  );

  return (
    <div className="quiz-panel">
      <div className="quiz-top">
        <div className="tabs" role="tablist" aria-label={t(lang, 'quizWord')}>
          {tabBtn('quiz', t(lang, 'quizWord'))}
          {tabBtn('overview', lang === 'nl' ? 'Voortgang' : 'Progress')}
          {tabBtn('sets', 'Sets')}
          {tabBtn('as', 'Anatomy Standard')}
          {tabBtn('stats', t(lang, 'statsTab'))}
        </div>
        <button className="chip" onClick={onExit}><Icon name="close" size={14} /> {t(lang, 'quizExit')}</button>
      </div>
      <p className="sub quiz-hint">{t(lang, 'quizModeHint')}</p>

      <div className="quiz-body" hidden={tab !== 'quiz'}>
        {phase === 'setup' && <PracticeRound lang={lang} count={practiceIds.length} minutes={practiceMinutes} busy={busy} onStart={() => practise(practiceIds)} />}
        {phase === 'setup' && <QuizSetup lang={lang} boot={boot} settings={settings} quiz={quiz} busy={busy} error={error} onChange={setSettings} onStart={() => void begin(settings)} onResume={() => void resume()} />}
        {phase === 'run' && sessionRef.current && (
          <QuizRun lang={lang} engine={engine} session={sessionRef.current} onProgress={(snap) => { if (!exam) updateQuiz((d) => ({ ...d, active: snap }), false); }} onFinish={finish} onQuit={quit} exam={!!exam} />
        )}
        {phase === 'review' && result && exam && (() => {
          const pct = result.asked ? Math.round((100 * result.correct) / result.asked) : 0;
          const pass = pct >= exam.passPct;
          return (
            <div className={'exam-summary ' + (pass ? 'pass' : 'fail')} role="status">
              <strong>{exam.title || (lang === 'nl' ? 'Examen' : 'Exam')}: {pct}%</strong>
              <span>{pass ? (lang === 'nl' ? 'voldoende' : 'pass') : (lang === 'nl' ? 'onvoldoende' : 'fail')} ({lang === 'nl' ? 'grens' : 'pass mark'} {exam.passPct}%)</span>
            </div>
          );
        })()}
        {phase === 'review' && result && <QuizReview lang={lang} appName={boot.config.fullName} result={result} byId={byId} onNew={() => { setExam(null); setPhase('setup'); }} onPractise={practise} onToast={onToast} />}
      </div>
      <div className="quiz-body" hidden={tab !== 'overview'}>
        <QuizOverview lang={lang} boot={boot} quiz={quiz} structures={structures} byId={byId} active={tab === 'overview'}
          practiceCount={practiceIds.length} practiceMinutes={practiceMinutes} busy={busy} onRound={() => practise(practiceIds)} onPractise={practise} />
      </div>
      <div className="quiz-body" hidden={tab !== 'sets'}>
        <SetsPanel lang={lang} boot={boot} engine={engine} quiz={quiz} structures={structures} byId={byId} active={tab === 'sets'} busy={busy}
          onPractise={practise} onExam={(ids, cfg) => { setTab('quiz'); startExam(ids, cfg); }} onToast={onToast} />
      </div>
      <div className="quiz-body" hidden={tab !== 'stats'}>
        <QuizStats lang={lang} boot={boot} quiz={quiz} settings={settings} byId={byId} onReset={reset} onPractise={practise} />
      </div>
    </div>
  );
}

// Quiz side panel: setup, running quiz, review and statistics. Progress is saved through `updateQuiz` after every answer.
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
import { QuizSession, type Lookup } from './session';

interface Props {
  lang: Lang; boot: Bootstrap; engine: ViewerEngine; quiz: QuizData;
  updateQuiz: (fn: (d: QuizData) => QuizData, immediate: boolean) => void;
  onExit: () => void; onToast: (m: string) => void;
}

type Phase = 'setup' | 'run' | 'review';

export function QuizPanel({ lang, boot, engine, quiz, updateQuiz, onExit, onToast }: Props) {
  const structures = useMemo(() => boot.layers.flatMap((l) => l.structures), [boot]);
  const byId = useMemo(() => new Map<string, Structure>(structures.map((s) => [s.id, s])), [structures]);
  const nameIndex = useMemo(() => new NameIndex(structures), [structures]);
  const lookup: Lookup = useMemo(() => ({ structure: (id) => byId.get(id), names: (s) => nameIndex.nameSetFor(s) }), [byId, nameIndex]);

  const [tab, setTab] = useState<'quiz' | 'as' | 'stats'>('quiz');
  const [phase, setPhase] = useState<Phase>('setup');
  const [settings, setSettings] = useState<QuizSettings>(quiz.lastSettings ?? defaultQuizSettings());
  const [result, setResult] = useState<SessionResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sessionRef = useRef<QuizSession | null>(null);

  const loadLayers = async (layers: LayerId[]) => {
    for (const l of layers) { engine.setLayerVisible(l, true); await engine.ensureLayer(l); }
  };

  const begin = async (s: QuizSettings, only?: Set<string>) => {
    setBusy(true); setError(null);
    try {
      await loadLayers(s.layers);
      const questions = generateQuiz(s, structures, engine.availableIds(), structureResults(quiz.sessions, s.lang), mulberry32((Date.now() ^ (Math.random() * 1e9)) >>> 0), only);
      if (questions.length === 0) { setError(t(lang, 'noPoolText')); return; }
      sessionRef.current = new QuizSession(s, questions, lookup, Date.now());
      updateQuiz((d) => ({ ...d, lastSettings: s, active: null }), true);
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
    const res = sess.result(Date.now(), 'S' + Date.now().toString(36));
    updateQuiz((d) => addSession(d, res), true);
    sessionRef.current = null;
    setResult(res); setPhase('review');
    engine.quizShow({});
  };

  const quit = () => { sessionRef.current = null; setPhase('setup'); engine.quizShow({}); };

  const practise = (ids: string[]) => {
    const layers = [...new Set(ids.map((id) => byId.get(id)?.layer).filter((l): l is LayerId => !!l))];
    if (layers.length === 0) return;
    void begin({ ...settings, layers, region: 'all', difficulty: 'expert', count: 'all', weakSpots: false, types: { type: true, click: true, attributes: false } }, new Set(ids));
  };

  const reset = (scope: ResetScope) => {
    updateQuiz((d) => resetScope(d, scope), true);
    if (scope.kind === 'all') { setSettings(defaultQuizSettings()); setResult(null); setPhase('setup'); sessionRef.current = null; }
    onToast(t(lang, 'clearedWord'));
  };

  return (
    <div className="quiz-panel">
      <div className="quiz-top">
        <div className="tabs" role="tablist" aria-label={t(lang, 'quizWord')}>
          <button role="tab" aria-selected={tab === 'quiz'} className={tab === 'quiz' ? 'selected' : ''} onClick={() => setTab('quiz')}>{t(lang, 'quizWord')}</button>
          <button role="tab" aria-selected={tab === 'stats'} className={tab === 'stats' ? 'selected' : ''} onClick={() => setTab('stats')}>{t(lang, 'statsTab')}</button>
        </div>
        <button className="chip" onClick={onExit}><Icon name="close" size={14} /> {t(lang, 'quizExit')}</button>
      </div>
      <p className="sub quiz-hint">{t(lang, 'quizModeHint')}</p>

      <div className="quiz-body" hidden={tab !== 'quiz'}>
        {phase === 'setup' && <QuizSetup lang={lang} boot={boot} settings={settings} quiz={quiz} busy={busy} error={error} onChange={setSettings} onStart={() => void begin(settings)} onResume={() => void resume()} />}
        {phase === 'run' && sessionRef.current && (
          <QuizRun lang={lang} engine={engine} session={sessionRef.current} onProgress={(snap) => updateQuiz((d) => ({ ...d, active: snap }), false)} onFinish={finish} onQuit={quit} />
        )}
        {phase === 'review' && result && <QuizReview lang={lang} appName={boot.config.fullName} result={result} byId={byId} onNew={() => setPhase('setup')} onPractise={practise} onToast={onToast} />}
      </div>
      <div className="quiz-body" hidden={tab !== 'stats'}>
        <QuizStats lang={lang} boot={boot} quiz={quiz} settings={settings} byId={byId} onReset={reset} onPractise={practise} />
      </div>
    </div>
  );
}

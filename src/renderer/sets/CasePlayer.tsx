// Plays one clinical case: stage by stage, a question with options, the reason after each answer, and the nerve or muscles lit up on the model.
// The result is kept on this device (localStorage osteo.cases.v1). A case that nobody marked as reviewed says so.
import { useEffect, useState } from 'react';
import type { LayerId, Structure } from '../../shared/types';
import type { ClinicalCase } from '../../shared/studySet';
import type { Lang } from '../i18n';
import type { ViewerEngine } from '../viewer/engine';

interface CourseEngine {
  ensureLayer(id: LayerId): Promise<void>;
  courseShow(only: string[], highlight: string[], focus: string[], angle: number | null): void;
  courseClear(): void;
}
interface Props { lang: Lang; engine: ViewerEngine; kase: ClinicalCase; byId: Map<string, Structure>; onClose: () => void }

const KEY = 'osteo.cases.v1';
function saveResult(id: string, score: number, total: number): void {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || '{}') as Record<string, { score: number; total: number; at: number }>;
    all[id] = { score, total, at: Date.now() };
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch { /* storage not available */ }
}

export function CasePlayer({ lang, engine, kase, byId, onClose }: Props) {
  const nl = lang === 'nl';
  const ce = engine as unknown as CourseEngine;
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const st = kase.stages[i];

  // the structures of this stage on the model
  useEffect(() => {
    let alive = true;
    const only = (st?.view?.only ?? []).filter((id) => byId.has(id));
    const hi = (st?.view?.highlight ?? []).filter((id) => byId.has(id));
    const all = [...new Set([...only, ...hi])];
    if (all.length === 0) { ce.courseClear(); return; }
    void (async () => {
      for (const l of new Set(all.map((id) => byId.get(id)!.layer))) await ce.ensureLayer(l);
      if (alive) ce.courseShow(only.length ? only : hi, hi, [], null);
    })();
    return () => { alive = false; };
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { ce.courseClear(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (n: number): void => {
    if (picked !== null || !st) return;
    setPicked(n);
    if (n === st.correct) setScore((s) => s + 1);
  };
  const next = (): void => {
    if (i + 1 < kase.stages.length) { setI(i + 1); setPicked(null); return; }
    saveResult(kase.id, score, kase.stages.length);
    setDone(true);
  };
  const again = (): void => { setI(0); setPicked(null); setScore(0); setDone(false); };

  return (
    <div className="case-player">
      <div className="case-head">
        <h3>{kase.title}</h3>
        <button type="button" className="chip" onClick={onClose}>{nl ? 'Sluiten' : 'Close'}</button>
      </div>
      <p className="muted small">{kase.reviewed ? (nl ? 'Volgens de maker nagekeken.' : 'Reviewed, according to the maker.') : (nl ? 'Niet nagekeken: gebruik dit om te oefenen, niet als bron.' : 'Not reviewed: use it to practise, not as a source.')}{kase.source ? ' · ' + kase.source : ''}</p>

      {!done && st && (
        <>
          <p className="muted small">{nl ? 'Stap' : 'Step'} {i + 1} {nl ? 'van' : 'of'} {kase.stages.length}</p>
          {st.text && <p>{st.text}</p>}
          <h4>{st.question}</h4>
          <div className="choices" role="group">
            {st.options.map((o, n) => (
              <button key={n} type="button" disabled={picked !== null}
                className={'choice' + (picked !== null && n === st.correct ? ' right' : '') + (picked === n && n !== st.correct ? ' wrong' : '')} onClick={() => pick(n)}>
                <kbd>{String.fromCharCode(65 + n)}</kbd> {o}
              </button>
            ))}
          </div>
          {picked !== null && (
            <div className={'fb ' + (picked === st.correct ? 'good' : 'bad')} role="status" aria-live="polite">
              <div className="fb-title">{picked === st.correct ? (nl ? 'Goed' : 'Correct') : (nl ? 'Niet helemaal' : 'Not quite')}</div>
              {st.why?.[picked] && <p>{st.why[picked]}</p>}
              {picked !== st.correct && st.why?.[st.correct] && <p><strong>{st.options[st.correct]}:</strong> {st.why[st.correct]}</p>}
              <button type="button" className="primary" autoFocus onClick={next}>{i + 1 >= kase.stages.length ? (nl ? 'Uitslag' : 'Result') : (nl ? 'Volgende' : 'Next')}</button>
            </div>
          )}
        </>
      )}

      {done && (
        <div>
          <p className="atlas-score">{score} / {kase.stages.length}</p>
          <div className="btn-row">
            <button type="button" className="chip" onClick={again}>{nl ? 'Opnieuw' : 'Again'}</button>
            <button type="button" className="primary" onClick={onClose}>{nl ? 'Klaar' : 'Done'}</button>
          </div>
        </div>
      )}
    </div>
  );
}

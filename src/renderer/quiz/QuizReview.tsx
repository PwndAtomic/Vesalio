// End-of-session review: score, mistakes with the correct names, export as PDF or image, practise the mistakes.
import { useMemo } from 'react';
import type { Structure } from '../../shared/types';
import type { SessionResult } from '../../shared/quizModel';
import { t, type Lang } from '../i18n';
import { EmptyState, Icon } from '../ui/States';
import { buildReportHtml, type ReportInput } from './report';
import { drawReportImage } from './reportImage';

interface Props {
  lang: Lang; appName: string; result: SessionResult; byId: Map<string, Structure>;
  onNew: () => void; onPractise: (ids: string[]) => void; onToast: (m: string) => void;
}

export const fmtDuration = (ms: number): string => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function buildReport(lang: Lang, appName: string, result: SessionResult, byId: Map<string, Structure>): ReportInput {
  const lines = result.records.map((r, i) => ({ r, i, s: byId.get(r.structureId) })).filter((x) => x.r.outcome !== 'correct' && x.s).map(({ r, i, s }) => ({
    question: `${i + 1}`, latin: s ? s.latin : r.structureId, dutch: s ? s.dutch : '', synonyms: s ? s.dutchSynonyms : [], outcome: r.outcome, given: r.given && r.kind === 'click' ? (byId.get(r.given)?.latin ?? null) : r.given,
  }));
  const acc = result.asked ? Math.round((100 * result.correct) / result.asked) : 0;
  return {
    appName, title: t(lang, 'reportTitle'), date: new Date(result.endedAt).toLocaleString(lang === 'nl' ? 'nl-BE' : 'en-GB'),
    summary: [[t(lang, 'accuracyWord'), `${acc}%`], [t(lang, 'questionsWord'), `${result.correct}/${result.asked}`], [t(lang, 'pointsWord'), String(result.points)], [t(lang, 'bestStreak'), String(result.bestStreak)], [t(lang, 'timeWord'), fmtDuration(result.endedAt - result.startedAt)]],
    mistakesTitle: t(lang, 'mistakesWord'), lines,
    labels: { yourAnswer: t(lang, 'yourAnswerWas'), correctAnswer: t(lang, 'answerWas'), synonyms: t(lang, 'synonyms'), outcome: { correct: t(lang, 'outCorrect'), wrong: t(lang, 'outWrong'), skipped: t(lang, 'outSkipped'), timeout: t(lang, 'outTimeout') }, noMistakes: t(lang, 'noMistakesMsg') },
    disclaimer: t(lang, 'disclaimer'),
  };
}

export function QuizReview({ lang, appName, result, byId, onNew, onPractise, onToast }: Props) {
  const report = useMemo(() => buildReport(lang, appName, result, byId), [lang, appName, result, byId]);
  const acc = result.asked ? Math.round((100 * result.correct) / result.asked) : 0;
  const missed = result.records.filter((r) => r.outcome !== 'correct').map((r) => r.structureId);
  const OUT = { correct: 'outCorrect', wrong: 'outWrong', skipped: 'outSkipped', timeout: 'outTimeout' } as const;

  return (
    <div className="quiz-review">
      <h3>{t(lang, 'reviewTitle')}</h3>
      <div className="score-ring" style={{ ['--pct' as string]: `${acc}%` }} role="img" aria-label={`${t(lang, 'accuracyWord')} ${acc}%`}><span>{acc}%</span></div>
      <div className="stat-cards">
        <div className="stat-card"><small>{t(lang, 'questionsWord')}</small><b>{result.correct}/{result.asked}</b></div>
        <div className="stat-card"><small>{t(lang, 'pointsWord')}</small><b>{result.points}</b></div>
        <div className="stat-card"><small>{t(lang, 'bestStreak')}</small><b>{result.bestStreak}</b></div>
        <div className="stat-card"><small>{t(lang, 'timeWord')}</small><b>{fmtDuration(result.endedAt - result.startedAt)}</b></div>
      </div>

      <h4>{t(lang, 'mistakesWord')} ({report.lines.length})</h4>
      {report.lines.length === 0 ? <EmptyState compact icon="check" title={t(lang, 'noMistakesMsg')} /> : (
        <ul className="mistake-list">
          {report.lines.map((l, i) => (
            <li key={i}>
              <div><strong>{l.latin}</strong> <span className="muted">· {l.dutch}</span></div>
              {l.synonyms.length > 0 && <div className="sub">{t(lang, 'synonyms')}: {l.synonyms.join(', ')}</div>}
              <div className="sub">{t(lang, OUT[l.outcome])}{l.given ? ` · ${t(lang, 'yourAnswerWas')}: ${l.given}` : ''}</div>
            </li>
          ))}
        </ul>
      )}

      <div className="btn-row">
        <button className="chip" onClick={async () => { const p = await window.osteo.exportQuizPdf(buildReportHtml(report)); if (p) onToast(`${t(lang, 'exportedTo')} ${p}`); }}><Icon name="box" size={14} /> {t(lang, 'exportPdf')}</button>
        <button className="chip" onClick={async () => { const p = await window.osteo.saveScreenshot(drawReportImage(report)); if (p) onToast(`${t(lang, 'exportedTo')} ${p}`); }}>{t(lang, 'exportImage')}</button>
      </div>
      <div className="btn-row">
        {missed.length > 0 && <button className="chip" onClick={() => onPractise(missed)}>{t(lang, 'practiseMistakes')}</button>}
        <button className="primary" onClick={onNew}>{t(lang, 'newQuiz')}</button>
      </div>
    </div>
  );
}

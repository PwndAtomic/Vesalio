// "Voortgang": today against the daily goal, what is due, how well each layer sticks, the weakest structures and the last 30 days.
// Everything is worked out on this device from the progress and the quiz data (see overview.ts); nothing is sent anywhere.
import type { Bootstrap, Structure } from '../../shared/types';
import { sanitizeProgress, type Progress } from '../../shared/progressModel';
import type { QuizData } from '../../shared/quizModel';
import type { Lang } from '../i18n';
import { getGoal } from '../profile';
import '../profile.css';
import { buildOverview, type LayerMastery } from './overview';
import { PracticeRound } from './PracticeRound';

interface Props {
  lang: Lang; boot: Bootstrap; quiz: QuizData; structures: Structure[]; byId: Map<string, Structure>; active: boolean;
  practiceCount: number; practiceMinutes: number; busy: boolean; onRound: () => void; onPractise: (ids: string[]) => void;
}

/** The newest progress this device has: the saved copy when there is one, otherwise what the app started with. */
export function readProgress(boot: Bootstrap): Progress | null {
  try {
    const raw = localStorage.getItem('osteo.progress');
    if (raw) { const p = sanitizeProgress(JSON.parse(raw)); if (p) return p; }
  } catch { /* unreadable: use the start copy */ }
  return boot.progress ?? null;
}

export function QuizOverview({ lang, boot, quiz, structures, byId, active, practiceCount, practiceMinutes, busy, onRound, onPractise }: Props) {
  if (!active) return null;
  const nl = lang === 'nl';
  const ov = buildOverview({ progress: readProgress(boot), quiz, structures, goal: getGoal(), now: Date.now() });
  const pct = Math.min(100, Math.round((ov.today / ov.goal) * 100));
  const layerName = (id: string): string => { const l = boot.layers.find((x) => x.id === id); return l ? (nl ? l.dutch : l.english) : id; };
  const share = (l: LayerMastery, v: number): string => (l.total > 0 ? Math.round((100 * v) / l.total) + '%' : '0%');
  const maxDay = Math.max(1, ...ov.days.map((d) => d.n));

  return (
    <div className="ov">
      <section className="prof-card" aria-label={nl ? 'Vandaag' : 'Today'}>
        <div className="prof-head"><span>{nl ? 'Vandaag geoefend' : 'Practised today'}</span><strong>{ov.today} / {ov.goal}</strong></div>
        <div className="prof-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><div className="prof-fill" style={{ width: pct + '%' }} /></div>
        <div className="prof-tiles">
          <div className="prof-tile"><b>{ov.streak}</b><span>{nl ? 'Dagen reeks' : 'Day streak'}</span></div>
          <div className="prof-tile"><b>{ov.best}</b><span>{nl ? 'Beste reeks' : 'Best streak'}</span></div>
          <div className="prof-tile"><b>{ov.learnedTotal}</b><span>{nl ? 'Geleerd' : 'Learned'}</span></div>
          <div className="prof-tile"><b>{ov.accuracy === null ? '–' : Math.round(ov.accuracy * 100) + '%'}</b><span>{nl ? 'Goed' : 'Correct'}</span></div>
        </div>
      </section>

      <PracticeRound lang={lang} count={practiceCount} minutes={practiceMinutes} busy={busy} onStart={onRound} />

      <section>
        <h4>{nl ? 'Hoe goed het blijft hangen' : 'How well it sticks'}</h4>
        {ov.layers.length === 0 && <p className="muted small">{nl ? 'Nog geen gegevens.' : 'No data yet.'}</p>}
        {ov.layers.map((l) => (
          <div className="ov-row" key={l.layer}>
            <div className="ov-row-head"><strong>{layerName(l.layer)}</strong><span className="muted small">{l.learned} / {l.total} {nl ? 'geleerd' : 'learned'}</span></div>
            <div className="ov-bar" role="img" aria-label={`${layerName(l.layer)}: ${share(l, l.stable)} ${nl ? 'stevig' : 'solid'}, ${share(l, l.learning)} ${nl ? 'bezig' : 'in progress'}`}>
              <i className="stable" style={{ width: share(l, l.stable) }} /><i className="learning" style={{ width: share(l, l.learning) }} />
            </div>
            <div className="muted small">{nl ? 'stevig' : 'solid'} {l.stable} · {nl ? 'bezig' : 'learning'} {l.learning} · {nl ? 'nieuw' : 'new'} {l.fresh}{l.due > 0 ? ` · ${nl ? 'te herhalen' : 'due'} ${l.due}` : ''}</div>
          </div>
        ))}
      </section>

      <section>
        <h4>{nl ? 'Zwakste punten' : 'Weakest points'}</h4>
        {ov.weak.length === 0 && <p className="muted small">{nl ? 'Geen zwakke punten: vanaf twee antwoorden per onderdeel verschijnen ze hier.' : 'No weak points: they show here from two answers per structure.'}</p>}
        {ov.weak.map((w) => {
          const s = byId.get(w.structureId);
          return (
            <div className="ov-weak" key={w.structureId}>
              <span lang="la">{s ? s.latin : w.structureId}</span>
              <span className="muted small">{Math.round(w.accuracy * 100)}% · {w.correct}/{w.asked}</span>
              <button type="button" className="chip" onClick={() => onPractise([w.structureId])}>{nl ? 'Oefen' : 'Practise'}</button>
            </div>
          );
        })}
        {ov.weak.length > 1 && <button type="button" className="chip" onClick={() => onPractise(ov.weak.map((w) => w.structureId))}>{nl ? 'Oefen alle zwakke punten' : 'Practise all weak points'}</button>}
      </section>

      <section>
        <h4>{nl ? 'Laatste 30 dagen' : 'Last 30 days'}</h4>
        <div className="ov-days" role="img" aria-label={nl ? `${ov.activeDays} actieve dagen, ${ov.activity} onderdelen geoefend` : `${ov.activeDays} active days, ${ov.activity} items practised`}>
          {ov.days.map((d) => <i key={d.key} className={d.today ? 'today' : undefined} style={{ height: d.n > 0 ? Math.max(8, Math.round((100 * d.n) / maxDay)) + '%' : '4%' }} />)}
        </div>
        <p className="muted small">{nl ? `${ov.activeDays} van 30 dagen actief · ${ov.sessions} quizsessies` : `${ov.activeDays} of 30 days active · ${ov.sessions} quiz sessions`}</p>
      </section>
    </div>
  );
}

// Statistics: accuracy, streaks, trend, per layer / region / language, weak spots, session history, resets.
import { useMemo, useState } from 'react';
import type { Bootstrap, Structure } from '../../shared/types';
import { bucketKey, groupStats, overall, trend, weakSpots, type QuizData, type QuizSettings, type ResetScope, type Row } from '../../shared/quizModel';
import { t, type Lang } from '../i18n';
import { ConfirmDialog } from '../ui/Dialogs';
import { EmptyState } from '../ui/States';
import { fmtDuration } from './QuizReview';

interface Props { lang: Lang; boot: Bootstrap; quiz: QuizData; settings: QuizSettings; byId: Map<string, Structure>; onReset: (s: ResetScope) => void; onPractise: (ids: string[]) => void }

const pct = (n: number): string => `${Math.round(n * 100)}%`;

function Sparkline({ values, label }: { values: number[]; label: string }) {
  if (values.length < 2) return null;
  const W = 280, H = 64, step = W / (values.length - 1);
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(H - 4 - v * (H - 8)).toFixed(1)}`).join(' ');
  return (
    <svg className="sparkline" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <polyline points={pts} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {values.map((v, i) => <circle key={i} cx={i * step} cy={H - 4 - v * (H - 8)} r="3" fill="var(--accent)" />)}
    </svg>
  );
}

function Bars({ rows, name }: { rows: Row[]; name: (k: string) => string }) {
  return (
    <ul className="bars">
      {rows.map((r) => (
        <li key={r.key}><span className="bar-name">{name(r.key)}</span><span className="bar-track" role="img" aria-label={pct(r.accuracy)}><i style={{ width: pct(r.accuracy) }} /></span><span className="bar-val">{pct(r.accuracy)} · {r.correct}/{r.asked}</span></li>
      ))}
    </ul>
  );
}

export function QuizStats({ lang, boot, quiz, settings, byId, onReset, onPractise }: Props) {
  const [confirm, setConfirm] = useState<ResetScope | null>(null);
  const sessions = quiz.sessions;
  const lookup = useMemo(() => (id: string) => { const s = byId.get(id); return s ? { layer: s.layer, region: s.region } : undefined; }, [byId]);
  const o = useMemo(() => overall(sessions), [sessions]);
  const regionName = useMemo(() => new Map(boot.regions.map((r) => [r.id, r.latin])), [boot]);
  const layerName = useMemo(() => new Map(boot.layers.map((l) => [l.id as string, l.latin])), [boot]);
  const weak = useMemo(() => weakSpots(sessions), [sessions]);
  const thisKey = bucketKey(settings.layers, settings.region, settings.lang);
  const langName = (k: string) => (k === 'latin' ? t(lang, 'langLatin') : k === 'dutch' ? t(lang, 'langDutch') : t(lang, 'both'));

  if (sessions.length === 0) return <EmptyState icon="info" title={t(lang, 'noHistory')} text={t(lang, 'quizProgressSaved')} />;

  return (
    <div className="quiz-stats">
      <h3>{t(lang, 'statsOverview')}</h3>
      <div className="stat-cards">
        <div className="stat-card"><small>{t(lang, 'accuracyWord')}</small><b>{pct(o.accuracy)}</b></div>
        <div className="stat-card"><small>{t(lang, 'sessionsWord')}</small><b>{o.sessions}</b></div>
        <div className="stat-card"><small>{t(lang, 'questionsWord')}</small><b>{o.correct}/{o.asked}</b></div>
        <div className="stat-card"><small>{t(lang, 'bestStreak')}</small><b>{o.bestStreak}</b></div>
        <div className="stat-card"><small>{t(lang, 'currentStreak')}</small><b>{o.currentStreak}</b></div>
        <div className="stat-card"><small>{t(lang, 'pointsWord')}</small><b>{o.points}</b></div>
      </div>

      <h4>{t(lang, 'trendTitle')}</h4>
      <Sparkline values={trend(sessions)} label={t(lang, 'trendTitle')} />

      <h4>{t(lang, 'byLayer')}</h4><Bars rows={groupStats(sessions, 'layer', lookup)} name={(k) => layerName.get(k) ?? k} />
      <h4>{t(lang, 'byRegion')}</h4><Bars rows={groupStats(sessions, 'region', lookup)} name={(k) => regionName.get(k) ?? k} />
      <h4>{t(lang, 'byLanguage')}</h4><Bars rows={groupStats(sessions, 'lang', lookup)} name={langName} />

      <h4>{t(lang, 'weakTitle')}</h4>
      {weak.length === 0 ? <p className="muted small">{t(lang, 'noWeak')}</p> : (
        <>
          <ul className="bars">{weak.map((w) => <li key={w.structureId}><span className="bar-name">{byId.get(w.structureId)?.latin ?? w.structureId}</span><span className="bar-track"><i className="low" style={{ width: pct(w.accuracy) }} /></span><span className="bar-val">{pct(w.accuracy)} · {w.correct}/{w.asked}</span></li>)}</ul>
          <button className="chip" onClick={() => onPractise(weak.map((w) => w.structureId))}>{t(lang, 'practiseWeak')}</button>
        </>
      )}

      <h4>{t(lang, 'historyTitle')}</h4>
      <ul className="history">
        {[...sessions].reverse().slice(0, 30).map((s) => (
          <li key={s.id}>
            <span>{new Date(s.endedAt).toLocaleDateString(lang === 'nl' ? 'nl-BE' : 'en-GB')}</span>
            <span>{s.layers.length > 1 ? 'mix' : s.layers[0]} · {s.region === 'all' ? t(lang, 'allRegions') : (regionName.get(s.region) ?? s.region)} · {langName(s.lang)}</span>
            <span><strong>{s.correct}/{s.asked}</strong> · {fmtDuration(s.endedAt - s.startedAt)}</span>
          </li>
        ))}
      </ul>

      <div className="btn-row">
        <button className="chip danger" onClick={() => setConfirm({ kind: 'bucket', key: thisKey })}>{t(lang, 'resetThis')}</button>
        <button className="chip danger" onClick={() => setConfirm({ kind: 'all' })}>{t(lang, 'resetAll')}</button>
      </div>
      {confirm && <ConfirmDialog lang={lang} title={t(lang, 'confirmTitle')} text={confirm.kind === 'all' ? t(lang, 'confirmResetAll') : t(lang, 'confirmResetThis')} confirmLabel={t(lang, 'confirmYes')} onCancel={() => setConfirm(null)} onConfirm={() => { onReset(confirm); setConfirm(null); }} />}
    </div>
  );
}

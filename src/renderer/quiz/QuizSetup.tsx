// Quiz settings: layer (or mix), answer language, level, region, number of questions, question types, timer.
import { useMemo } from 'react';
import type { Bootstrap, Difficulty, LayerId } from '../../shared/types';
import { COUNTS, type AnswerLang, type QuizCount, type QuizData, type QuizSettings } from '../../shared/quizModel';
import { t, type Lang } from '../i18n';
import { EmptyState } from '../ui/States';
import { poolFor, attrValue } from './generate';

interface Props {
  lang: Lang; boot: Bootstrap; settings: QuizSettings; quiz: QuizData; busy: boolean; error: string | null;
  onChange: (s: QuizSettings) => void; onStart: () => void; onResume: () => void;
}

function Segmented<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => <button key={String(v)} role="radio" aria-checked={value === v} className={value === v ? 'selected' : ''} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  );
}

export function QuizSetup({ lang, boot, settings, quiz, busy, error, onChange, onStart, onResume }: Props) {
  const usable = boot.layers.filter((l) => l.status !== 'not-available' && l.structures.length > 0);
  const all = useMemo(() => boot.layers.flatMap((l) => l.structures), [boot]);
  const pool = useMemo(() => poolFor(settings, all), [settings, all]);
  const regions = useMemo(() => {
    const ids = new Set(all.filter((s) => settings.layers.includes(s.layer)).map((s) => s.region));
    return boot.regions.filter((r) => ids.has(r.id));
  }, [boot, all, settings.layers]);
  const layerValue: string = settings.layers.length > 1 ? 'mix' : settings.layers[0];
  const hasMuscleData = settings.layers.includes('muscles') && all.some((s) => s.layer === 'muscles' && (attrValue(s, 'origin') || attrValue(s, 'innervation')));
  const set = (patch: Partial<QuizSettings>) => onChange({ ...settings, ...patch });
  const active = quiz.active;

  return (
    <div className="quiz-setup">
      {active && (
        <div className="resume-card">
          <div><strong>{t(lang, 'quizResumeInfo')}</strong> · {active.index}/{active.questions.length}</div>
          <button className="chip" disabled={busy} onClick={onResume}>{t(lang, 'quizResume')}</button>
        </div>
      )}

      <label className="form-col">{t(lang, 'setupLayer')}
        <select value={layerValue} onChange={(e) => set({ layers: e.target.value === 'mix' ? (usable.map((l) => l.id) as LayerId[]) : [e.target.value as LayerId], region: 'all' })}>
          {boot.layers.map((l) => {
            const ok = usable.some((u) => u.id === l.id);
            return <option key={l.id} value={l.id} disabled={!ok}>{l.latin} · {lang === 'nl' ? l.dutch : l.english}{ok ? '' : ` — ${t(lang, 'notAvailable')}`}</option>;
          })}
          <option value="mix">{t(lang, 'mixOption')}</option>
        </select>
      </label>

      <div className="form-col">{t(lang, 'answerLang')}
        <Segmented<AnswerLang> label={t(lang, 'answerLang')} value={settings.lang} options={[['latin', t(lang, 'langLatin')], ['dutch', t(lang, 'langDutch')], ['both', t(lang, 'langBoth')]]} onChange={(v) => set({ lang: v })} />
      </div>

      <div className="form-col">{t(lang, 'diffQ')}
        <Segmented<Difficulty> label={t(lang, 'diffQ')} value={settings.difficulty} options={[['beginner', t(lang, 'beginner')], ['intermediate', t(lang, 'intermediate')], ['expert', t(lang, 'expert')]]} onChange={(v) => set({ difficulty: v })} />
      </div>

      <label className="form-col">{t(lang, 'regionQ')}
        <select value={settings.region} onChange={(e) => set({ region: e.target.value })}>
          <option value="all">{t(lang, 'allRegions')}</option>
          {regions.map((r) => <option key={r.id} value={r.id}>{r.latin}</option>)}
        </select>
      </label>

      <div className="form-col">{t(lang, 'countQ')}
        <Segmented<QuizCount> label={t(lang, 'countQ')} value={settings.count} options={COUNTS.map((c): [QuizCount, string] => [c, c === 'all' ? (settings.region === 'all' ? t(lang, 'all') : t(lang, 'countAllIn')) : String(c)])} onChange={(v) => set({ count: v })} />
      </div>

      <fieldset className="quiz-types">
        <legend>{t(lang, 'typesQ')}</legend>
        <label className="row"><input type="checkbox" checked={settings.types.type} onChange={(e) => set({ types: { ...settings.types, type: e.target.checked } })} /> {t(lang, 'typeName')}</label>
        <label className="row"><input type="checkbox" checked={settings.types.click} onChange={(e) => set({ types: { ...settings.types, click: e.target.checked } })} /> {t(lang, 'clickName')}</label>
        <label className="row"><input type="checkbox" disabled={!hasMuscleData} checked={settings.types.attributes && hasMuscleData} onChange={(e) => set({ types: { ...settings.types, attributes: e.target.checked } })} /> {t(lang, 'attrQ')}</label>
        {!hasMuscleData && <div className="sub">{t(lang, 'attrNeeds')}</div>}
      </fieldset>

      <label className="row"><input type="checkbox" checked={settings.timed} onChange={(e) => set({ timed: e.target.checked })} /> {t(lang, 'timedQ')}</label>
      {settings.timed && (
        <label className="form-col">{t(lang, 'secondsQ')}: {settings.seconds}
          <input type="range" min={5} max={60} step={5} value={settings.seconds} onChange={(e) => set({ seconds: Number(e.target.value) })} />
        </label>
      )}
      <label className="row"><input type="checkbox" checked={settings.weakSpots} onChange={(e) => set({ weakSpots: e.target.checked })} /> {t(lang, 'weakQ')}</label>

      <div className="sub">{pool.length} {t(lang, 'poolWord')} · {t(lang, 'quizProgressSaved')}</div>
      {(pool.length === 0 || error) && <EmptyState compact icon="alert" title={t(lang, 'noPoolTitle')} text={error ?? t(lang, 'noPoolText')} />}
      <button className="primary start-btn" disabled={busy || pool.length === 0 || (!settings.types.type && !settings.types.click && !settings.types.attributes)} onClick={onStart}>{busy ? t(lang, 'loadingLayers') : t(lang, 'quizStartBtn')}</button>
    </div>
  );
}

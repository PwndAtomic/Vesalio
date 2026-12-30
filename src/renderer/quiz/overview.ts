// What the person has done and how well it sticks, from the data that is already kept (point 15 of the plan). Pure: no DOM, time is passed in.
// Activity per day = structures marked as learned + the larger of (quiz answers) and (cards last reviewed that day). The last review of a card is worked out from its due date and interval
// (it is the day the card was last moved), so flashcard days count too, but only the latest review of each card: an older day can look quieter than it was.
import type { Progress } from '../../shared/progressModel';
import { overall, weakSpots, type QuizData, type SrsCard, type Weak } from '../../shared/quizModel';
import type { Structure } from '../../shared/types';
import { DAY } from '../lab/srs';

export const dayKey = (ms: number): string => { const d = new Date(ms); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const dayStart = (ms: number): number => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
const shiftDays = (ms: number, n: number): number => { const d = new Date(ms); d.setDate(d.getDate() + n); return d.getTime(); };
export const lastReviewAt = (c: SrsCard): number => (c.interval > 0 ? c.due - c.interval * DAY : c.due - 10 * 60_000);

const META_LAYERS = new Set(['bodyregions', 'reference', 'insertions']);
export const STABLE_DAYS = 21;

export interface LayerMastery { layer: string; total: number; learned: number; stable: number; learning: number; fresh: number; due: number }
export interface Overview {
  today: number; goal: number; streak: number; best: number;
  learnedTotal: number; dueTotal: number; sessions: number; accuracy: number | null;
  layers: LayerMastery[]; weak: Weak[];
  days: { key: string; n: number; today: boolean }[];
  activeDays: number; activity: number;
}

interface Input { progress: Progress | null; quiz: QuizData; structures: Structure[]; goal: number; now: number }

export function buildOverview(i: Input): Overview {
  const { progress, quiz, structures, goal, now } = i;
  const learnedMap = progress?.learned ?? {};
  const bump = (m: Map<string, number>, k: string, n = 1): void => { m.set(k, (m.get(k) ?? 0) + n); };
  const learnedDay = new Map<string, number>(), answerDay = new Map<string, number>(), cardDay = new Map<string, number>();
  for (const t of Object.values(learnedMap)) if (typeof t === 'number') bump(learnedDay, dayKey(t));
  for (const s of quiz.sessions) bump(answerDay, dayKey(s.endedAt || s.startedAt), s.records.length);
  for (const c of Object.values(quiz.srs)) bump(cardDay, dayKey(lastReviewAt(c)));
  const act = new Map<string, number>();
  for (const k of new Set([...learnedDay.keys(), ...answerDay.keys(), ...cardDay.keys()])) act.set(k, (learnedDay.get(k) ?? 0) + Math.max(answerDay.get(k) ?? 0, cardDay.get(k) ?? 0));
  const n = (ms: number): number => act.get(dayKey(ms)) ?? 0;

  let streak = 0, cursor = now;
  if (n(cursor) === 0) cursor = shiftDays(cursor, -1);
  while (n(cursor) > 0 && streak < 3650) { streak++; cursor = shiftDays(cursor, -1); }

  // the longest run of days in a row
  const starts = [...act.entries()].filter(([, v]) => v > 0).map(([k]) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); }).sort((a, b) => a - b);
  let best = 0, run = 0, prev = 0;
  for (const t of starts) {
    run = prev && dayKey(shiftDays(t, -1)) === dayKey(prev) ? run + 1 : 1;
    if (run > best) best = run;
    prev = t;
  }

  const days: Overview['days'] = [];
  const todayStart = dayStart(now);
  for (let k = 29; k >= 0; k--) { const ms = shiftDays(todayStart, -k); days.push({ key: dayKey(ms), n: n(ms), today: k === 0 }); }

  // how well it sticks, per layer
  const dueBase = new Set<string>();
  for (const [id, c] of Object.entries(quiz.srs)) if (c.due <= now) dueBase.add(id);
  const byLayer = new Map<string, LayerMastery>();
  let dueTotal = 0;
  for (const s of structures) {
    if (s.members || META_LAYERS.has(s.layer)) continue;
    const m = byLayer.get(s.layer) ?? { layer: s.layer, total: 0, learned: 0, stable: 0, learning: 0, fresh: 0, due: 0 };
    const c = quiz.srs[s.id];
    m.total++;
    if (learnedMap[s.id]) m.learned++;
    if (!c) m.fresh++; else if (c.interval >= STABLE_DAYS) m.stable++; else m.learning++;
    if (dueBase.has(s.id)) { m.due++; dueTotal++; }
    byLayer.set(s.layer, m);
  }

  const o = overall(quiz.sessions);
  return {
    today: n(now), goal: Math.max(1, goal), streak, best,
    learnedTotal: Object.keys(learnedMap).length, dueTotal, sessions: o.sessions, accuracy: o.asked > 0 ? o.accuracy : null,
    layers: [...byLayer.values()].sort((a, b) => b.total - a.total),
    weak: weakSpots(quiz.sessions, undefined, 5),
    days, activeDays: days.filter((d) => d.n > 0).length, activity: days.reduce((a, d) => a + d.n, 0),
  };
}

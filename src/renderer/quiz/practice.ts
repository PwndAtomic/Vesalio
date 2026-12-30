// Practising what is weak, automatically (point 14 of the plan). Pure: time and randomness are passed in, no DOM.
// - Every answer to a "type the name" or "click the part" question also moves the spaced-repetition card of that structure (the cards of the flashcards): wrong, skipped or too late = again, right with a hint or a second try = hard,
//   right and fast = easy, otherwise good. Questions about origin, insertion, action and innervation do not touch the cards (they ask about relations, not about finding the structure).
// - The "practice round" picks what is due, what is answered badly and what keeps going wrong, and mixes in a few new ones.
import type { Structure } from '../../shared/types';
import type { AnswerRecord, QuizData, QuizSettings, SessionResult, SrsCard } from '../../shared/quizModel';
import { DAY, review, type Grade } from '../lab/srs';
import { difficultyAllowed } from '../viewer/regionIndex';

const FEED_KEY = 'osteo.quiz.feedSrs';
/** The cards follow the quiz unless localStorage osteo.quiz.feedSrs = '0'. */
export const feedsSrs = (): boolean => { try { return localStorage.getItem(FEED_KEY) !== '0'; } catch { return true; } };

const counts = (r: AnswerRecord): boolean => r.kind === 'type' || r.kind === 'click';

export function gradeFor(r: AnswerRecord, medianMs: number): Grade {
  if (r.outcome !== 'correct') return 'again';
  if (r.hints > 0 || r.attempts > 1) return 'hard';
  return r.ms > 0 && r.ms < medianMs * 0.6 ? 'easy' : 'good';
}

/** Moves the cards for the answers of one finished session. */
export function applyRecords(srs: Record<string, SrsCard>, records: AnswerRecord[], now: number): Record<string, SrsCard> {
  const out = { ...srs };
  const ms = records.filter((r) => counts(r) && r.outcome === 'correct' && r.ms > 0).map((r) => r.ms).sort((a, b) => a - b);
  const median = ms.length >= 3 ? ms[Math.floor(ms.length / 2)] : 8000;
  for (const r of records) {
    if (!counts(r)) continue;
    out[r.structureId] = review(out[r.structureId], gradeFor(r, median), now);
  }
  return out;
}

export interface Stat { asked: number; correct: number; lastWrongAt: number }

export function statsOf(sessions: SessionResult[]): Map<string, Stat> {
  const m = new Map<string, Stat>();
  for (const s of sessions) {
    for (const r of s.records) {
      if (!counts(r)) continue;
      const x = m.get(r.structureId) ?? { asked: 0, correct: 0, lastWrongAt: 0 };
      x.asked++;
      if (r.outcome === 'correct') x.correct++; else x.lastWrongAt = Math.max(x.lastWrongAt, s.endedAt || s.startedAt);
      m.set(r.structureId, x);
    }
  }
  return m;
}

/** How much a structure needs practice: overdue, often forgotten, often wrong, wrong recently (the weight of a mistake halves in about ten days). */
export function priority(card: SrsCard | undefined, st: Stat | undefined, now: number): number {
  if (!card && !st) return 0;
  const overdue = card && card.due <= now ? Math.min(3, 1 + (now - card.due) / (Math.max(1, card.interval) * DAY)) : 0;
  const lapse = card ? Math.min(2, card.lapses * 0.5) : 0;
  const err = st && st.asked > 0 ? 1 - st.correct / st.asked : 0;
  const recent = st && st.lastWrongAt ? Math.exp(-(now - st.lastWrongAt) / (14 * DAY)) : 0;
  return overdue + lapse + 2 * err * (0.5 + 0.5 * recent);
}

function shuffle<T>(list: T[], rng: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export interface PracticeOptions { structures: Structure[]; quiz: QuizData; settings: QuizSettings; now: number; rng: () => number; limit?: number; newLimit?: number }

/** The structures for one practice round; empty when nothing needs repeating. */
export function pickPractice(o: PracticeOptions): string[] {
  const limit = o.limit ?? 12, newLimit = o.newLimit ?? 3;
  const stats = statsOf(o.quiz.sessions);
  const pool = o.structures.filter((s) => !s.members);
  const need: { id: string; p: number }[] = [];
  for (const s of pool) {
    const card = o.quiz.srs[s.id], st = stats.get(s.id);
    if (!card && !st) continue;
    const due = !!card && card.due <= o.now;
    const weak = !!st && st.asked >= 2 && st.correct / st.asked < 0.8;
    const lapsing = !!card && card.lapses >= 2;
    if (due || weak || lapsing) need.push({ id: s.id, p: priority(card, st, o.now) });
  }
  if (need.length === 0) return [];
  need.sort((a, b) => b.p - a.p || (a.id < b.id ? -1 : 1));
  const ids = need.slice(0, limit).map((x) => x.id);
  const room = Math.min(newLimit, limit - ids.length);
  if (room > 0) {
    const fresh = pool.filter((s) => !o.quiz.srs[s.id] && !stats.has(s.id) && o.settings.layers.includes(s.layer) && difficultyAllowed(s.difficulty, o.settings.difficulty));
    for (const s of shuffle(fresh, o.rng).slice(0, room)) ids.push(s.id);
  }
  return ids;
}

/** Whole minutes for n questions, from how long recent answers took (twelve seconds when there is no history). */
export function estimateMinutes(n: number, sessions: SessionResult[]): number {
  const ms: number[] = [];
  for (const s of sessions.slice(-10)) for (const r of s.records) if (r.ms > 0) ms.push(r.ms);
  const avg = ms.length >= 5 ? Math.min(60000, Math.max(4000, ms.reduce((a, b) => a + b, 0) / ms.length)) : 12000;
  return Math.max(1, Math.round((n * avg) / 60000));
}

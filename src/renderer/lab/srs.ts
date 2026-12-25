// Spaced repetition (SM-2 style) for the flashcards. Pure functions: time and randomness are passed in.
import type { SrsCard } from '../../shared/quizModel';

export const DAY = 86_400_000;
export type Grade = 'again' | 'hard' | 'good' | 'easy';
export const GRADES: Grade[] = ['again', 'hard', 'good', 'easy'];

export const newCard = (now: number): SrsCard => ({ ease: 2.5, interval: 0, reps: 0, lapses: 0, due: now });

export function review(card: SrsCard | undefined, grade: Grade, now: number): SrsCard {
  const c = card ?? newCard(now);
  const clampEase = (e: number) => Math.min(3.5, Math.max(1.3, e));
  switch (grade) {
    case 'again':
      return { ease: clampEase(c.ease - 0.2), interval: 0, reps: 0, lapses: c.lapses + 1, due: now + 10 * 60_000 };
    case 'hard': {
      const interval = Math.max(1, Math.round(c.interval * 1.2));
      return { ease: clampEase(c.ease - 0.15), interval, reps: c.reps, lapses: c.lapses, due: now + interval * DAY };
    }
    case 'good': {
      const reps = c.reps + 1;
      const interval = reps === 1 ? 1 : reps === 2 ? 3 : Math.max(c.interval + 1, Math.round(c.interval * c.ease));
      return { ease: c.ease, interval, reps, lapses: c.lapses, due: now + interval * DAY };
    }
    case 'easy': {
      const reps = c.reps + 1;
      const interval = reps === 1 ? 3 : reps === 2 ? 6 : Math.max(c.interval + 2, Math.round(c.interval * c.ease * 1.3));
      return { ease: clampEase(c.ease + 0.15), interval, reps, lapses: c.lapses, due: now + interval * DAY };
    }
  }
}

export interface SrsSummary { due: number; fresh: number; learned: number }

export function summary(cards: Record<string, SrsCard>, ids: string[], now: number): SrsSummary {
  let due = 0, fresh = 0, learned = 0;
  for (const id of ids) {
    const c = cards[id];
    if (!c) fresh++; else { learned++; if (c.due <= now) due++; }
  }
  return { due, fresh, learned };
}

/** Due cards first (longest overdue first), then new cards in random order, up to the limits. */
export function pickSession(cards: Record<string, SrsCard>, ids: string[], now: number, opts: { newLimit: number; maxTotal: number }, rng: () => number): string[] {
  const due = ids.filter((id) => cards[id] && cards[id].due <= now).sort((a, b) => cards[a].due - cards[b].due || (a < b ? -1 : 1));
  const fresh = ids.filter((id) => !cards[id]);
  for (let i = fresh.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [fresh[i], fresh[j]] = [fresh[j], fresh[i]]; }
  return [...due, ...fresh.slice(0, opts.newLimit)].slice(0, opts.maxTotal);
}

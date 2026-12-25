// Questions from the Anatomy Standard term lists (Latin <-> English), grouped by body part.
import type { AnatomyStandardData } from './types';

export interface AsEntry { latin: string; english: string; bodyPart: string | null; page: string; caption: string }
export type AsMode = 'latin-english' | 'english-latin' | 'mixed';
export interface AsQuestion { prompt: string; promptIsLatin: boolean; options: string[]; correctIndex: number; entry: AsEntry }
export interface AsOptions { bodyPart: string; mode: AsMode; count: number | 'all' }

export const normalizeTerm = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

/** Every term once (the same Latin term on several pages counts once, the first page wins). */
export function flattenTerms(data: AnatomyStandardData | null): AsEntry[] {
  const seen = new Set<string>(), out: AsEntry[] = [];
  for (const p of data?.pages ?? []) for (const s of p.sections) for (const t of s.terms) {
    const key = normalizeTerm(t.latin);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({ latin: t.latin, english: t.english, bodyPart: s.bodyPart ?? p.bodyPart, page: p.title, caption: s.caption });
  }
  return out;
}

export function countsPerPart(entries: AsEntry[]): Record<string, number> {
  const c: Record<string, number> = {};
  for (const e of entries) { const k = e.bodyPart ?? 'other'; c[k] = (c[k] ?? 0) + 1; }
  return c;
}

function shuffle<T>(a: T[], rng: () => number): T[] {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [x[i], x[j]] = [x[j] as T, x[i] as T]; }
  return x;
}

export function buildAsQuestions(all: AsEntry[], opts: AsOptions, rng: () => number): AsQuestion[] {
  const pool = all.filter((e) => opts.bodyPart === 'all' || e.bodyPart === opts.bodyPart);
  const chosen = shuffle(pool, rng).slice(0, opts.count === 'all' ? pool.length : opts.count);
  return chosen.map((entry, i) => {
    const latinFirst = opts.mode === 'latin-english' || (opts.mode === 'mixed' && i % 2 === 0);
    const answer = latinFirst ? entry.english : entry.latin;
    const others = shuffle(pool.length >= 4 ? pool : all, rng).filter((e) => e !== entry && normalizeTerm(latinFirst ? e.english : e.latin) !== normalizeTerm(answer));
    const same = others.filter((e) => e.page === entry.page), rest = others.filter((e) => e.page !== entry.page);
    const wrong: string[] = [];
    for (const e of [...same, ...rest]) { const v = latinFirst ? e.english : e.latin; if (!wrong.includes(v)) wrong.push(v); if (wrong.length === 3) break; }
    const options = shuffle([answer, ...wrong], rng);
    return { prompt: latinFirst ? entry.latin : entry.english, promptIsLatin: latinFirst, options, correctIndex: options.indexOf(answer), entry };
  });
}

// Answer checking for "type the name": ignores case, diacritics and side words, accepts Dutch synonyms and
// parenthetical alternatives, tolerates small typos, but never accepts a typo that turns the answer into a
// different structure (for example "Vertebra thoracica III" typed for "II").
import type { Structure } from '../../shared/types';
import type { AnswerLang } from '../../shared/quizModel';
import { normalize } from '../search/searchIndex';

export interface NameSet { latin: string; dutch: string; synonyms: string[]; others: string[] }
export interface CheckResult { correct: boolean; matched: 'latin' | 'dutch' | 'synonym' | null; typo: boolean; distance: number }

const SIDE_WORDS = new Set(['dexter', 'dextra', 'dextrum', 'sinister', 'sinistra', 'sinistrum', 'dext', 'sin', 'rechts', 'links', 'rechter', 'linker', 'right', 'left']);

/** Optimal-string-alignment distance (insert, delete, replace, swap of neighbours = 1) with early exit above `max`. */
export function osaDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  let prevPrev = prev2;
  for (let i = 1; i <= a.length; i++) {
    const cur: number[] = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] && prevPrev[j - 2] !== undefined) v = Math.min(v, prevPrev[j - 2] + 1);
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prevPrev = prev; prev = cur;
  }
  return prev[b.length];
}

/** How many typos are tolerated for an answer of this length. */
export const typoBudget = (len: number): number => (len <= 4 ? 0 : len <= 8 ? 1 : 2);

/** Roman numerals and digits in a normalised name; names that differ here are different structures. */
export function numeralSignature(norm: string): string {
  return norm.split(' ').filter((t) => /^\d+$/.test(t) || /^(?=[ivxlcdm]+$)m{0,3}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$/.test(t)).join(' ');
}

/** Normalises user input: lower case, no diacritics, no brackets content-less punctuation, no side words. */
export function cleanInput(raw: string): string {
  return normalize(raw).split(' ').filter((t) => t && !SIDE_WORDS.has(t)).join(' ');
}

/** All accepted written forms of one name: full text, text without brackets, and (for multi-word or Latin) the bracket content. */
export function variantsOf(name: string, allowSingleWordBracket: boolean): string[] {
  const out = new Set<string>();
  const full = cleanInput(name);
  if (full) out.add(full);
  const main = cleanInput(name.replace(/\([^)]*\)/g, ' '));
  if (main) out.add(main);
  for (const m of name.matchAll(/\(([^)]*)\)/g)) {
    const inner = cleanInput(m[1]);
    if (inner && (allowSingleWordBracket || inner.split(' ').length >= 2)) out.add(inner);
  }
  return [...out];
}

interface Variant { norm: string; source: 'latin' | 'dutch' | 'synonym' }

export function expectedVariants(names: NameSet, lang: AnswerLang): Variant[] {
  const v: Variant[] = [];
  if (lang !== 'dutch') for (const norm of variantsOf(names.latin, true)) v.push({ norm, source: 'latin' });
  if (lang !== 'latin') {
    for (const norm of variantsOf(names.dutch, false)) v.push({ norm, source: 'dutch' });
    for (const syn of names.synonyms) for (const norm of variantsOf(syn, false)) v.push({ norm, source: 'synonym' });
  }
  return v;
}

export function checkAnswer(input: string, names: NameSet, lang: AnswerLang): CheckResult {
  const c = cleanInput(input);
  const miss: CheckResult = { correct: false, matched: null, typo: false, distance: -1 };
  if (!c) return miss;
  const expected = expectedVariants(names, lang);
  const exact = expected.find((e) => e.norm === c);
  if (exact) return { correct: true, matched: exact.source, typo: false, distance: 0 };
  const expectedSet = new Set(expected.map((e) => e.norm));
  const others = names.others.filter((o) => !expectedSet.has(o));
  if (others.includes(c)) return miss; // exactly another structure's name
  let best: { e: Variant; d: number } | null = null;
  for (const e of expected) {
    const budget = typoBudget(Math.min(e.norm.length, c.length));
    if (budget === 0) continue;
    const d = osaDistance(c, e.norm, budget);
    if (d > budget || d === 0) continue;
    if (numeralSignature(c) !== numeralSignature(e.norm)) continue;
    if (!best || d < best.d) best = { e, d };
  }
  if (!best) return miss;
  // Reject when another structure's name is at least as close: the answer is ambiguous, not a typo.
  for (const o of others) if (osaDistance(c, o, best.d) <= best.d) return miss;
  return { correct: true, matched: best.e.source, typo: true, distance: best.d };
}

/** Normalised names of all structures, used to protect against typo matches that hit a different structure. */
export class NameIndex {
  private readonly owners = new Map<string, Set<string>>();
  private readonly byId = new Map<string, Structure>();

  constructor(structures: Structure[]) {
    for (const s of structures) {
      this.byId.set(s.id, s);
      for (const n of this.allVariants(s)) { const set = this.owners.get(n) ?? new Set<string>(); set.add(s.id); this.owners.set(n, set); }
    }
  }

  private allVariants(s: Structure): string[] {
    return [...variantsOf(s.latin, true), ...variantsOf(s.dutch, false), ...s.dutchSynonyms.flatMap((x) => variantsOf(x, false))];
  }

  nameSetFor(s: Structure): NameSet {
    // Left/right twins share their names: they are the same answer, not "other" structures.
    const twins = new Set<string>();
    for (const o of this.byId.values()) if (o.id === s.id || (o.layer === s.layer && !!s.latin.trim() && cleanInput(o.latin) === cleanInput(s.latin))) twins.add(o.id);
    const others: string[] = [];
    for (const [name, ids] of this.owners) { let own = false; for (const id of ids) if (twins.has(id)) { own = true; break; } if (!own) others.push(name); }
    return { latin: s.latin, dutch: s.dutch, synonyms: s.dutchSynonyms, others };
  }
}

/** The text shown as "the answer": Latin for Latin/both, preferred Dutch term for Dutch. */
export function preferredAnswer(s: Pick<Structure, 'latin' | 'dutch'>, lang: AnswerLang): string {
  return lang === 'dutch' ? s.dutch : s.latin;
}

export interface Hint { level: number; text: string }

/** Progressive hints: 1 first letter, 2 length and word shape, 3 first letter of every word, 4 about half of the letters. */
export function buildHint(answer: string, level: number): Hint {
  const clean = answer.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  const words = clean.split(' ');
  const lvl = Math.max(1, Math.min(4, Math.floor(level)));
  if (!clean) return { level: lvl, text: '' };
  if (lvl === 1) return { level: 1, text: `${clean[0]}…` };
  const mask = (w: string, keep: (i: number) => boolean) => [...w].map((ch, i) => (/\p{L}|\d/u.test(ch) && !keep(i) ? '_' : ch)).join('');
  if (lvl === 2) return { level: 2, text: words.map((w) => mask(w, () => false)).join(' ') + `  (${words.map((w) => w.length).join(' + ')})` };
  if (lvl === 3) return { level: 3, text: words.map((w) => mask(w, (i) => i === 0)).join(' ') };
  return { level: 4, text: words.map((w) => mask(w, (i) => i === 0 || i % 2 === 0)).join(' ') };
}

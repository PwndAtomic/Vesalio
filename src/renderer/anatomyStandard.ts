// Looks up Anatomy Standard term lists for a structure (matching on the Latin name).
import type { AnatomyStandardData, AsPage, AsSection, AsTerm } from '../shared/types';
import { normalizeTerm } from '../shared/asQuiz';

export interface AsHit { page: AsPage; section: AsSection; term: AsTerm }
export type AsIndex = Map<string, AsHit[]>;

export function buildAsIndex(data: AnatomyStandardData | null): AsIndex {
  const index: AsIndex = new Map();
  for (const page of data?.pages ?? []) for (const section of page.sections) for (const term of section.terms) {
    const key = normalizeTerm(term.latin);
    if (!key) continue;
    const list = index.get(key) ?? [];
    list.push({ page, section, term });
    index.set(key, list);
  }
  return index;
}

/** Up to three hits on different pages. */
export function asHitsFor(index: AsIndex, latin: string): AsHit[] {
  const out: AsHit[] = [], pages = new Set<string>();
  for (const h of index.get(normalizeTerm(latin)) ?? []) {
    if (pages.has(h.page.url)) continue;
    pages.add(h.page.url);
    out.push(h);
    if (out.length === 3) break;
  }
  return out;
}

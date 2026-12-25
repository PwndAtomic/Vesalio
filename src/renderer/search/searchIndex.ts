// Offline search over Latin names, Dutch names and Dutch synonyms of all layers (and landmarks).
// Accent-insensitive, prefix/word/substring matching and a small typo tolerance.
import type { Landmark, LayerInfo } from '../../shared/types';
import { aliasesFor } from './everyday';

export interface SearchDoc {
  id: string;                 // structure id, or landmarkId@structureId for landmarks
  kind: 'structure' | 'landmark';
  structureId: string;
  latin: string;              // display text (with side tag for sided structures)
  dutch: string;
  synonyms: string[];
  layer: string;
  category: string;
  region: string;
  unverified: boolean;
}

export interface SearchHit { doc: SearchDoc; score: number; matched: 'latin' | 'dutch' | 'synonym'; matchedText: string }

export function normalize(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Levenshtein distance with an early exit once the distance exceeds `max`. */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (cur[j] < rowMin) rowMin = cur[j];
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

interface Prepared { doc: SearchDoc; latinN: string; dutchN: string; synN: string[] }

function fieldScore(field: string, q: string, tokens: string[]): number {
  if (!field) return 0;
  if (field === q) return 100;
  if (field.startsWith(q)) return 90;
  if (field.includes(' ' + q)) return 75;
  if (field.includes(q)) return 60;
  const words = field.split(' ');
  if (tokens.length > 1 && tokens.every((t) => words.some((w) => w.startsWith(t)))) return 55;
  if (tokens.length === 1 && q.length >= 4) {
    const max = q.length >= 8 ? 2 : 1;
    let best = max + 1;
    for (const w of words) {
      if (w.length < 3) continue;
      const d = Math.min(editDistance(q, w, max), editDistance(q, w.slice(0, q.length), max));
      if (d < best) best = d;
    }
    if (best <= max) return best === 0 ? 50 : 40 - (best - 1) * 8;
  }
  return 0;
}

export class SearchIndex {
  private readonly items: Prepared[];

  constructor(docs: SearchDoc[]) {
    this.items = docs.map((doc) => ({ doc, latinN: normalize(doc.latin), dutchN: normalize(doc.dutch), synN: doc.synonyms.map(normalize) }));
  }

  get size(): number { return this.items.length; }

  search(query: string, limit = 12): SearchHit[] {
    const q = normalize(query);
    if (!q) return [];
    const tokens = q.split(' ');
    const hits: SearchHit[] = [];
    for (const it of this.items) {
      let best = 0, matched: SearchHit['matched'] = 'latin', text = it.doc.latin;
      const l = fieldScore(it.latinN, q, tokens);
      if (l > best) { best = l; matched = 'latin'; text = it.doc.latin; }
      const d = fieldScore(it.dutchN, q, tokens);
      if (d > best) { best = d; matched = 'dutch'; text = it.doc.dutch; }
      for (let i = 0; i < it.synN.length; i++) {
        const s = fieldScore(it.synN[i], q, tokens) * 0.92;
        if (s > best) { best = s; matched = 'synonym'; text = it.doc.synonyms[i]; }
      }
      if (best > 0) hits.push({ doc: it.doc, score: best + (it.doc.kind === 'structure' ? 0.5 : 0), matched, matchedText: text });
    }
    hits.sort((a, b) => b.score - a.score || a.doc.latin.length - b.doc.latin.length || (a.doc.latin < b.doc.latin ? -1 : a.doc.latin > b.doc.latin ? 1 : a.doc.id < b.doc.id ? -1 : 1));
    return hits.slice(0, limit);
  }
}

const sideTag = (side: string): string => (side === 'dexter' ? ' (dext.)' : side === 'sinister' ? ' (sin.)' : '');

export function buildSearchDocs(layers: LayerInfo[], landmarks: Landmark[]): SearchDoc[] {
  const docs: SearchDoc[] = [];
  const all = layers.flatMap((l) => l.structures);
  for (const s of all) {
    docs.push({
      id: s.id, kind: 'structure', structureId: s.id, latin: s.latin + sideTag(s.side), dutch: s.dutch, synonyms: [...s.dutchSynonyms, ...aliasesFor(s)],
      layer: s.layer, category: s.category, region: s.region, unverified: s.verification === 'UNVERIFIED',
    });
  }
  for (const lm of landmarks) {
    for (const s of all) {
      if (s.latin !== lm.structureLatin) continue;
      docs.push({
        id: `${lm.id}@${s.id}`, kind: 'landmark', structureId: s.id, latin: lm.latin + sideTag(s.side), dutch: lm.dutch, synonyms: [],
        layer: s.layer, category: 'Landmark', region: s.region, unverified: lm.verification === 'UNVERIFIED',
      });
    }
  }
  return docs;
}

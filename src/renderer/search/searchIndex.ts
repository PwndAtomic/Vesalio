// Offline search over Latin names, Dutch names and Dutch synonyms of all layers (and landmarks).
// Accent-insensitive, prefix/word/substring matching and a small typo tolerance.
import type { Landmark, LayerInfo, Side } from '../../shared/types';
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
  side?: Side;
  regionLabel?: string;
  layerLabel?: string;
  bodyPart?: string;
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

interface Prepared { doc: SearchDoc; latinN: string; dutchN: string; synN: string[]; words: string[]; metadata: string }
export interface SearchFilters { layer?: string; side?: Side | 'all'; kind?: SearchDoc['kind'] | 'all'; region?: string }

const SIDE_WORDS: Record<string, Side> = { left: 'sinister', l: 'sinister', links: 'sinister', linker: 'sinister', linkse: 'sinister', sinister: 'sinister', sinistra: 'sinister', sinistrum: 'sinister', sin: 'sinister', right: 'dexter', r: 'dexter', rechts: 'dexter', rechter: 'dexter', rechtse: 'dexter', dexter: 'dexter', dextra: 'dexter', dextrum: 'dexter', dext: 'dexter', midline: 'midline' };
const TYPE_WORDS: Record<string, string> = { muscles: 'muscles', spieren: 'muscles', musculi: 'muscles', nerves: 'nerves', zenuwen: 'nerves', nervi: 'nerves', bones: 'skeleton', botten: 'skeleton', skelet: 'skeleton', skeleton: 'skeleton', ligaments: 'ligaments', banden: 'ligaments', joints: 'joints', gewrichten: 'joints', vessels: 'vessels', bloedvaten: 'vessels', organs: 'organs', organen: 'organs' };
const WORD_EQUIV: Record<string,string> = { m: 'musculus', muscle: 'musculus', spier: 'musculus', n: 'nervus', nerve: 'nervus', zenuw: 'nervus', a: 'arteria', artery: 'arteria', slagader: 'arteria', v: 'vena', vein: 'vena', ader: 'vena', lig: 'ligamentum', ligament: 'ligamentum' };
const canonicalWord = (w: string) => WORD_EQUIV[w] ?? w;
const wordsOf = (s: string) => normalize(s).split(' ').filter(Boolean).map(canonicalWord);

function parseQuery(raw: string, filters: SearchFilters): { q: string; tokens: string[]; side?: Side; layer?: string } {
  const tokens = normalize(raw).split(' ').filter(Boolean);
  let side: Side | undefined = filters.side !== 'all' ? filters.side : undefined;
  let layer = filters.layer;
  const kept = tokens.filter(w => {
    if (SIDE_WORDS[w] && (w.length > 1 || tokens.length > 1)) { side ??= SIDE_WORDS[w]; return false; }
    if (TYPE_WORDS[w]) { layer ??= TYPE_WORDS[w]; return false; }
    return true;
  });
  return { q: kept.join(' '), tokens: kept.map(canonicalWord), side, layer };
}

function fieldScore(field: string, q: string, tokens: string[], fuzzy: boolean): number {
  if (!field) return 0;
  if (field === q) return 100;
  const canonical = wordsOf(field).join(' '), cq = tokens.join(' ');
  if (canonical === cq) return 97;
  if (field.startsWith(q) || canonical.startsWith(cq)) return 90;
  if (field.includes(' ' + q)) return 75;
  if (field.includes(q)) return 60;
  const words = wordsOf(field);
  if (tokens.every(t => words.some(w => w.startsWith(t)))) return 55;
  if (!fuzzy || tokens.some(t => t.length < 3)) return 0;
  let errors = 0;
  for (const token of tokens) {
    if (words.some(w => w.startsWith(token))) continue;
    const max = token.length >= 8 ? 2 : token.length >= 4 ? 1 : 0;
    let best = max + 1;
    for (const w of words) {
      if (w.length < 3) continue;
      const d = Math.min(editDistance(token, w, max), editDistance(token, w.slice(0, token.length), max));
      best = Math.min(best, d);
    }
    if (best > max) return 0;
    errors += best;
  }
  return errors <= 2 ? 40 - errors * 4 : 0;
}

export class SearchIndex {
  private readonly items: Prepared[];
  private readonly cache = new Map<string, SearchHit[]>();
  readonly layers: { id: string; label: string }[];

  constructor(docs: SearchDoc[]) {
    this.items = docs.map(doc => {
      const latinN = normalize(doc.latin), dutchN = normalize(doc.dutch), synN = doc.synonyms.map(normalize);
      const metadata = normalize([doc.region, doc.regionLabel, doc.category, doc.bodyPart, doc.layerLabel].filter(Boolean).join(' '));
      return { doc, latinN, dutchN, synN, metadata, words: [...new Set(wordsOf([latinN, dutchN, ...synN, metadata].join(' ')))] };
    });
    this.layers = [...new Map(docs.map(d => [d.layer, { id: d.layer, label: d.layerLabel ?? d.layer }])).values()];
  }

  get size(): number { return this.items.length; }
  find(id: string): SearchDoc | undefined { return this.items.find(it => it.doc.id === id)?.doc; }

  /** Filtered full anatomy catalog; never runs fuzzy matching for empty queries. */
  browse(filters: SearchFilters = {}, limit = 100): SearchHit[] {
    return this.rank('', filters, false).slice(0, limit);
  }

  private rank(query: string, filters: SearchFilters, fuzzy: boolean): SearchHit[] {
    const { q, tokens, side, layer } = parseQuery(query, filters);
    const hits: SearchHit[] = [];
    for (const it of this.items) {
      if (filters.region && it.doc.region !== filters.region || layer && it.doc.layer !== layer || side && it.doc.side !== side || filters.kind && filters.kind !== 'all' && filters.kind !== it.doc.kind) continue;
      let best = 0, matched: SearchHit['matched'] = 'latin', text = it.doc.latin;
      if (!q) best = 1;
      else {
        const l = fieldScore(it.latinN, q, tokens, fuzzy);
        if (l > best) { best = l; matched = 'latin'; text = it.doc.latin; }
        const d = fieldScore(it.dutchN, q, tokens, fuzzy);
        if (d > best) { best = d; matched = 'dutch'; text = it.doc.dutch; }
        for (let i = 0; i < it.synN.length; i++) {
          const s = fieldScore(it.synN[i], q, tokens, fuzzy) * 0.96;
          if (s > best) { best = s; matched = 'synonym'; text = it.doc.synonyms[i]; }
        }
        // Mixed language/region queries: every token must have a matching word.
        if (best < 48 && tokens.every(t => it.words.some(w => w.startsWith(t)))) best = 48;
      }
      if (best > 0) hits.push({ doc: it.doc, score: best + (it.doc.kind === 'structure' ? 0.5 : 0), matched, matchedText: text });
    }
    hits.sort((a, b) => b.score - a.score || (q ? a.doc.latin.length - b.doc.latin.length : 0) || a.doc.latin.localeCompare(b.doc.latin) || a.doc.id.localeCompare(b.doc.id));
    return hits;
  }

  search(query: string, limit = 12, filters: SearchFilters = {}): SearchHit[] {
    const q = normalize(query);
    if (!q) return [];
    const key = JSON.stringify([q, filters]);
    let hits = this.cache.get(key);
    if (!hits) {
      hits = this.rank(q, filters, false);
      if (hits.length < 12 && q.length >= 4) {
        const known = new Set(hits.map(h => h.doc.id));
        hits.push(...this.rank(q, filters, true).filter(h => !known.has(h.doc.id)));
      }
      if (this.cache.size >= 24) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(key, hits);
    }
    return hits.slice(0, limit);
  }
}

const sideTag = (side: string): string => (side === 'dexter' ? ' (dext.)' : side === 'sinister' ? ' (sin.)' : '');

const commonTerms: Record<string,string[]>={
  clavicula:['sleutelbeen','collarbone','clavicle'],scapula:['schouderblad','shoulder blade'],
  sternum:['borstbeen','breastbone'],patella:['knieschijf','kneecap'],tibia:['scheenbeen','shinbone'],
  fibula:['kuitbeen','calf bone'],femur:['dijbeen','thigh bone'],humerus:['opperarmbeen','upper arm bone'],
  radius:['spaakbeen'],ulna:['ellepijp'],mandibula:['onderkaak','lower jaw'],
  'ligamentum cruciatum anterius':['acl','vkb','voorste kruisband'],
  'ligamentum cruciatum posterius':['pcl','akb','achterste kruisband'],
  'nervus ischiadicus':['sciatic nerve','heupzenuw'], 'tendo calcaneus':['achillespees','achilles tendon']
};
export function buildSearchDocs(layers: LayerInfo[], landmarks: Landmark[], regions: { id: string; latin: string; dutch: string; english: string }[] = []): SearchDoc[] {
  const docs: SearchDoc[] = [];
  const all = layers.flatMap((l) => l.structures);
  const regionMap = new Map(regions.map(r => [r.id, [r.latin, r.dutch, r.english].join(' ')]));
  const layerMap = new Map(layers.map(l => [l.id, [l.latin, l.dutch, l.english].join(' / ')]));
  for (const s of all) {
    docs.push({
      id: s.id, kind: 'structure', structureId: s.id, latin: s.latin + sideTag(s.side), dutch: s.dutch, synonyms: [...new Set([...s.dutchSynonyms, ...aliasesFor(s), ...(commonTerms[normalize(s.latin).replace(/\b(dexter|dextra|dextrum|sinister|sinistra|sinistrum)\b/g,'').trim()]??[]), s.meshName.replace(/_/g, ' ').replace(/\.[lr]$/i, '')])].filter(Boolean),
      layer: s.layer, category: s.category, region: s.region, side: s.side, regionLabel: regionMap.get(s.region), layerLabel: layerMap.get(s.layer), bodyPart: s.bodyPart, unverified: s.verification === 'UNVERIFIED',
    });
  }
  for (const lm of landmarks) {
    for (const s of all) {
      if (s.latin !== lm.structureLatin) continue;
      docs.push({
        id: `${lm.id}@${s.id}`, kind: 'landmark', structureId: s.id, latin: lm.latin + sideTag(s.side), dutch: lm.dutch, synonyms: [],
        layer: s.layer, category: 'Landmark', region: s.region, side: s.side, regionLabel: regionMap.get(s.region), layerLabel: layerMap.get(s.layer), bodyPart: s.bodyPart, unverified: lm.verification === 'UNVERIFIED',
      });
    }
  }
  return docs;
}

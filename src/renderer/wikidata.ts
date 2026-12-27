// Extra muscle and nerve information from Wikidata (CC0), read from LOCAL files: data-wikidata/muscles.json and data-wikidata/nerves.json (made by scripts/wikidata-import.mjs and scripts/wikidata-nerves.mjs, shipped with the app).
// No live requests to Wikidata: the files are fetched from the app itself, once each, and kept in memory. Nothing here is checked by an anatomist: the panel says so.
export interface WdRef { q: string; la: string; en: string }
export interface WdEntry { wikidata: string; origin: WdRef[]; insertion: WdRef[]; innervatedBy: WdRef[]; arterialSupply: WdRef[]; action: WdRef[] }
export interface WdPack { retrieved: string; entries: Record<string, WdEntry> }
export type WdField = 'origin' | 'insertion' | 'innervatedBy' | 'arterialSupply' | 'action';
export interface NerveEntry { wikidata: string; branchOf: WdRef[]; partOf: WdRef[]; branches: WdRef[]; innervates: WdRef[]; muscles: string[] }
export interface NervePack { retrieved: string; entries: Record<string, NerveEntry>; muscleNerves: Record<string, string[]> }
export type NerveField = 'branchOf' | 'partOf' | 'branches' | 'innervates';

// Wikidata properties behind the fields (each checked on wikidata.org): P3490 muscle origin, P3491 muscle insertion, P3189 innervated by (and P3190 innervates, turned around), P2286 arterial supply, P3310 muscle action.
// Nerves: P3261 anatomical branch of (what a nerve is formed from), P361 part of, P3262 has anatomical branch, P3190 innervates.
export const WD_FIELDS: WdField[] = ['origin', 'insertion', 'innervatedBy', 'arterialSupply', 'action'];
export const NERVE_FIELDS: NerveField[] = ['branchOf', 'partOf', 'branches', 'innervates'];
export const WD_BADGE = { nl: 'Wikidata · CC0 · Niet anatomisch geverifieerd', en: 'Wikidata · CC0 · Not anatomically verified' };
// The blocks are called "Spiergegevens" / "Muscle data" and "Zenuwgegevens" / "Nerve data"; the source is named in the badge under them and in the link to the item.
export const WD_TEXT = {
  nl: { title: 'Spiergegevens', hide: 'Verberg', show: 'Tonen', off: 'Spier- en zenuwgegevens (Wikidata) verborgen', link: 'Open in Wikidata', origin: 'Origo', insertion: 'Insertio', innervatedBy: 'Innervatie', arterialSupply: 'Arteriële bloedvoorziening', action: 'Functie' },
  en: { title: 'Muscle data', hide: 'Hide', show: 'Show', off: 'Muscle and nerve data (Wikidata) hidden', link: 'Open in Wikidata', origin: 'Origin', insertion: 'Insertion', innervatedBy: 'Innervation', arterialSupply: 'Arterial supply', action: 'Function' },
};
export const NERVE_TEXT = {
  nl: { title: 'Zenuwgegevens', branchOf: 'Gevormd uit', partOf: 'Onderdeel van', branches: 'Vertakkingen', innervates: 'Innerveert (Wikidata)', musclesIn: 'Spieren in dit model', nerveIn: 'Zenuw in dit model', markMuscles: 'Markeer spieren in 3D', markNerve: 'Markeer zenuw in 3D', clear: 'Markering wissen' },
  en: { title: 'Nerve data', branchOf: 'Formed from', partOf: 'Part of', branches: 'Branches', innervates: 'Innervates (Wikidata)', musclesIn: 'Muscles in this model', nerveIn: 'Nerve in this model', markMuscles: 'Mark muscles in 3D', markNerve: 'Mark nerve in 3D', clear: 'Clear marking' },
};

const QID = /^Q[1-9]\d{0,12}$/;
const str = (x: unknown): string => (typeof x === 'string' ? x : '');
const idList = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string' && v.length > 0 && v.length < 200) : []);

function refs(x: unknown): WdRef[] {
  if (!Array.isArray(x)) return [];
  const out: WdRef[] = [];
  for (const r of x) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    const q = str(o.q);
    if (QID.test(q)) out.push({ q, la: str(o.la).slice(0, 200), en: str(o.en).slice(0, 200) });
  }
  return out;
}

/** Accepts only CC0 data: the file and every entry must say CC0-1.0, and every item number must look like Q123. Anything else is dropped. */
export function validatePack(x: unknown): WdPack | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (o.license !== 'CC0-1.0' || !o.entries || typeof o.entries !== 'object') return null;
  const entries: Record<string, WdEntry> = {};
  for (const [id, v] of Object.entries(o.entries as Record<string, unknown>)) {
    if (!v || typeof v !== 'object') continue;
    const e = v as Record<string, unknown>;
    const q = str(e.wikidata);
    if (!QID.test(q) || e.license !== 'CC0-1.0') continue;
    entries[id] = { wikidata: q, origin: refs(e.origin), insertion: refs(e.insertion), innervatedBy: refs(e.innervatedBy), arterialSupply: refs(e.arterialSupply), action: refs(e.action) };
  }
  return { retrieved: str(o.retrieved), entries };
}

/** The same rules for the nerve file; it also carries the nerve-muscle links (our own structure ids). */
export function validateNervePack(x: unknown): NervePack | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (o.license !== 'CC0-1.0' || !o.entries || typeof o.entries !== 'object') return null;
  const entries: Record<string, NerveEntry> = {};
  const kept = new Set<string>();
  for (const [id, v] of Object.entries(o.entries as Record<string, unknown>)) {
    if (!v || typeof v !== 'object') continue;
    const e = v as Record<string, unknown>;
    const q = str(e.wikidata);
    if (!QID.test(q) || e.license !== 'CC0-1.0') continue;
    entries[id] = { wikidata: q, branchOf: refs(e.branchOf), partOf: refs(e.partOf), branches: refs(e.branches), innervates: refs(e.innervates), muscles: idList(e.muscles) };
    kept.add(id);
  }
  const muscleNerves: Record<string, string[]> = {};
  if (o.muscleNerves && typeof o.muscleNerves === 'object') {
    for (const [m, list] of Object.entries(o.muscleNerves as Record<string, unknown>)) {
      const ok = idList(list).filter((n) => kept.has(n));
      if (ok.length > 0) muscleNerves[m] = ok;
    }
  }
  return { retrieved: str(o.retrieved), entries, muscleNerves };
}

let cached: Promise<WdPack | null> | null = null;
let cachedNerves: Promise<NervePack | null> | null = null;
/** Loads the local file once; every later call gets the same result. Offline-safe: a missing file gives null. */
export function loadWikidata(): Promise<WdPack | null> {
  if (!cached) cached = fetch('data-wikidata/muscles.json').then((r) => (r.ok ? (r.json() as Promise<unknown>) : null)).then(validatePack).catch(() => null);
  return cached;
}
export function loadNerves(): Promise<NervePack | null> {
  if (!cachedNerves) cachedNerves = fetch('data-wikidata/nerves.json').then((r) => (r.ok ? (r.json() as Promise<unknown>) : null)).then(validateNervePack).catch(() => null);
  return cachedNerves;
}
export function resetWikidataCache(): void { cached = null; cachedNerves = null; }

/** Latin name when Wikidata has one, otherwise the English label, otherwise the item number. */
export const refLabel = (r: WdRef): string => r.la || r.en || r.q;
export const refLang = (r: WdRef): 'la' | 'en' => (r.la ? 'la' : 'en');
export const wikidataUrl = (q: string): string | null => (QID.test(q) ? 'https://www.wikidata.org/wiki/' + q : null);

function dedupeRefs(list: WdRef[]): WdRef[] {
  const seen = new Set<string>();
  return list.filter((r) => (seen.has(r.q) ? false : (seen.add(r.q), true)));
}
/** The fields that have something to show; empty fields are left out. */
export function visibleFields(e: WdEntry): { field: WdField; refs: WdRef[] }[] {
  const out: { field: WdField; refs: WdRef[] }[] = [];
  for (const field of WD_FIELDS) { const list = dedupeRefs(e[field]); if (list.length > 0) out.push({ field, refs: list }); }
  return out;
}
export function visibleNerveFields(e: NerveEntry): { field: NerveField; refs: WdRef[] }[] {
  const out: { field: NerveField; refs: WdRef[] }[] = [];
  for (const field of NERVE_FIELDS) { const list = dedupeRefs(e[field]); if (list.length > 0) out.push({ field, refs: list }); }
  return out;
}

const PREF = 'vesalio.wikidata.show';
/** The on/off choice lives on this device only. On by default. */
export function readEnabled(storage?: Pick<Storage, 'getItem'>): boolean {
  try { return (storage ?? localStorage).getItem(PREF) !== '0'; } catch { return true; }
}
export function writeEnabled(on: boolean, storage?: Pick<Storage, 'setItem'>): void {
  try { (storage ?? localStorage).setItem(PREF, on ? '1' : '0'); } catch { /* storage not available: the choice is kept for this session only */ }
}

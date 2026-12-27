// Loads the Anatomy Standard pages: first from the public data repository over Wi-Fi / mobile data (jsDelivr, then GitHub itself; pictures are fetched only when a page is opened),
// the last downloaded copy when there is no network, and the copy that came with the app or site as the last resort (pages.json; its pictures come from the public repository when they are not bundled).
// When nothing works, asProblem() tells what went wrong at each place.
// Names are shown in Latin (page titles are made from the Latin file names) and Dutch (from the app's own names); English translations are not shown.
// Thumbnails: the data (pages.json) has no thumb for most pages, so every page without one gets the first usable picture of the page (a clean picture without names, preferably a markup or single picture) as its thumbnail.
import { getCached, putCached } from '../ios/diskCache';

const BASES = [
  'https://cdn.jsdelivr.net/gh/PwndAtomic/osteoatlas-anatomystandard@main/',
  'https://raw.githubusercontent.com/PwndAtomic/osteoatlas-anatomystandard/main/',
];

interface Fig { a: string; b: string | null; kind?: string }
interface Term { la: string; en: string }
interface Page { id: string; title: string; orig?: string; thumb?: string; section: string; figures: Fig[]; terms: Term[] }
interface Data { pages: Page[] }

const problems: string[] = [];
/** What went wrong while loading, one short piece per place that was tried (empty when it worked). */
export const asProblem = (): string => problems.join(' \u00b7 ');

export const norm = (x: string): string => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\b(dexter|dextra|dextrum|sinister|sinistra|sinistrum)\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

let dutchMap: Record<string, string> = {};
export const setDutch = (m: Record<string, string>): void => { dutchMap = m; };
export const dutchOf = (latin: string): string => dutchMap[norm(latin)] ?? '';

const ABBR: Record<string, string> = { art: 'articulatio', artt: 'articulationes', lig: 'ligamentum', ligg: 'ligamenta', m: 'musculus', mm: 'musculi', n: 'nervus', nn: 'nervi', a: 'arteria', aa: 'arteriae', v: 'vena', vv: 'venae' };
export const latinTitle = (id: string): string => {
  const last = id.split('/').pop() ?? id;
  const words: string[] = [];
  for (const x of last.replace(/_/g, '-').split('-').filter(Boolean)) {
    const isCode = /^[a-z]{1,2}\d+$/i.test(x);
    const w = isCode ? x.charAt(0).toUpperCase() + x.slice(1) : (ABBR[x.toLowerCase()] ?? x);
    if (isCode && words.length > 0 && /^[A-Z][a-z]?\d+/.test(words[words.length - 1].split('\u2013').pop() ?? '')) words[words.length - 1] += '\u2013' + w;
    else words.push(w);
  }
  const s = words.join(' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const SHORT: [RegExp, string][] = [
  [/\bArticulationes\b/g, 'Artt.'], [/\bArticulatio\b/g, 'Art.'], [/\bLigamenta\b/g, 'Ligg.'], [/\bLigamentum\b/g, 'Lig.'],
  [/\bMusculi\b/g, 'Mm.'], [/\bMusculus\b/g, 'M.'], [/\bNervus\b/g, 'N.'], [/\bArteria\b/g, 'A.'], [/\bVena\b/g, 'V.'],
  [/\bProcessus\b/g, 'Proc.'], [/\bTuberculum\b/g, 'Tub.'], [/\bVertebrae\b/g, 'Vertt.'], [/\bVertebra\b/g, 'Vert.'], [/\bFacies\b/g, 'Fac.'],
  [/\bForamen\b/g, 'For.'], [/\bIntervertebralis\b/g, 'Intervert.'], [/\bIntervertebrales\b/g, 'Intervert.'], [/\bMembrana\b/g, 'Membr.'],
];
/** Short form for lists: usual anatomical abbreviations (Lig., Artt., M., ...). */
export const shortName = (name: string): string => SHORT.reduce((s, [re, to]) => s.replace(re, to), name);

/** The picture that stands for a page in lists: its own thumb when the data has one, otherwise the first usable picture (a clean one without names; markup and single pictures first). */
function thumbOf(p: Page): string | undefined {
  if (p.thumb) return p.thumb;
  const figs = (p.figures ?? []).filter((f) => typeof f.a === 'string' && f.a.length > 0);
  const best = figs.find((f) => f.kind === 'markup') ?? figs.find((f) => f.kind === 'single') ?? figs[0];
  return best?.a;
}

function localize(d: Data): Data {
  return {
    ...d,
    pages: d.pages.map((p) => {
      const thumb = thumbOf(p);
      if (p.section === 'biomechanics') return { ...p, thumb, terms: p.terms.map((t) => ({ la: t.la, en: dutchOf(t.la) })) };
      const la = latinTitle(p.id), nl = dutchOf(la);
      return { ...p, thumb, orig: p.title, title: nl && nl.toLowerCase() !== la.toLowerCase() ? `${la} \u00b7 ${nl}` : la, terms: p.terms.map((t) => ({ la: t.la, en: dutchOf(t.la) })) };
    }),
  };
}

const place = (url: string): string => (url.includes('jsdelivr') ? 'jsDelivr' : url.includes('githubusercontent') ? 'GitHub' : 'app');

async function read(url: string, prefix: string): Promise<Data | null> {
  const label = place(url);
  try {
    const r = await fetch(url);
    if (!r.ok) { problems.push(`${label}: HTTP ${r.status}`); return null; }
    const d = (await r.json()) as Data;
    if (!d || !Array.isArray(d.pages) || d.pages.length === 0) { problems.push(`${label}: empty`); return null; }
    if (prefix) for (const p of d.pages) { if (p.thumb) p.thumb = prefix + p.thumb; for (const f of p.figures ?? []) { f.a = prefix + f.a; if (f.b) f.b = prefix + f.b; } }
    return d;
  } catch (e) {
    problems.push(`${label}: ${e instanceof Error ? e.message : 'error'}`);
    return null;
  }
}

let raw: Promise<Data | null> | null = null;
export async function loadAS(): Promise<Data | null> {
  if (import.meta.env.VITE_NO_AS) return null; // Anatomy Standard is not shown
  raw ??= (async () => {
    problems.length = 0;
    for (const base of BASES) {
      const remote = await read(base + 'pages.json', base);
      if (remote) { problems.length = 0; void putCached('as:pages', remote); return remote; }
    }
    const kept = await getCached<Data>('as:pages');
    if (kept) { problems.length = 0; return kept; }
    const local = await read('data-as/pages.json', '');
    if (!local) return null;
    // the pictures: from the app when they came along, otherwise from the public repository
    const first = local.pages.find((p) => p.thumb || (p.figures ?? []).length > 0);
    const probe = first ? (first.thumb ?? first.figures[0]?.a ?? '') : '';
    let bundled = false;
    if (probe) { try { bundled = (await fetch(probe, { method: 'HEAD' })).ok; } catch { bundled = false; } }
    if (!bundled) for (const p of local.pages) { if (p.thumb) p.thumb = BASES[0] + p.thumb; for (const f of p.figures ?? []) { f.a = BASES[0] + f.a; if (f.b) f.b = BASES[0] + f.b; } }
    return local;
  })();
  const pending = raw;
  const d = await pending.catch(() => null);
  if (!d && raw === pending) raw = null;
  return d ? localize(JSON.parse(JSON.stringify(d)) as Data) : null;
}

// Clinical cases (point 19 of the plan). Two sources: cases that people write (they arrive in a study set, see shared/studySet.ts) and a few that are derived from the data:
// "a patient can no longer do these movements: which nerve is damaged?", made from which muscles a nerve supplies (the innervation text of the muscles) and what those muscles do.
// The derived ones are only as good as the data: they are marked as not reviewed, they leave out structures that are marked UNVERIFIED, and they are about the anatomy of the loss, never about treatment. Pure.
import type { Structure } from '../../shared/types';
import type { ClinicalCase } from '../../shared/studySet';
import { mulberry32 } from '../quiz/generate';

const norm = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const nerveKey = (latin: string): string => norm(latin).replace(/^(nervus|n) /, '');
const hash = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const shortText = (t: string, n: number): string => (t.length <= n ? t : t.slice(0, n - 1).trimEnd() + '…');

interface Nerve { key: string; s: Structure; muscles: Structure[] }

export function deficitCases(structures: Structure[], lang: 'nl' | 'en', max = 12): ClinicalCase[] {
  const L = (nl: string, en: string): string => (lang === 'nl' ? nl : en);
  const name = (s: Structure): string => (lang === 'nl' && s.dutch !== s.latin ? s.dutch : s.latin);
  const muscles = structures.filter((s) => s.layer === 'muscles' && !s.members && s.innervation && s.attachments?.action && s.verification !== 'UNVERIFIED');
  const mNorm = new Map(muscles.map((m) => [m.id, ' ' + norm(m.innervation ?? '') + ' ']));
  const seen = new Set<string>();
  const nerves: Nerve[] = [];
  for (const n of structures) {
    if (n.layer !== 'nerves' || n.members || n.verification === 'UNVERIFIED') continue;
    const key = nerveKey(n.latin);
    if (key.length < 5 || seen.has(key)) continue;
    seen.add(key);
    const supplied: Structure[] = [];
    const used = new Set<string>();
    for (const m of muscles) {
      if (used.has(m.latin) || !mNorm.get(m.id)!.includes(' ' + key + ' ')) continue;
      used.add(m.latin);
      supplied.push(m);
    }
    if (supplied.length >= 2) nerves.push({ key, s: n, muscles: supplied });
  }
  const out: ClinicalCase[] = [];
  for (const n of nerves.sort((a, b) => b.muscles.length - a.muscles.length).slice(0, max)) {
    const rng = mulberry32(hash(n.key));
    const others = nerves.filter((x) => x.key !== n.key).map((x) => ({ x, r: rng() })).sort((a, b) => a.r - b.r).slice(0, 3).map((o) => o.x);
    if (others.length < 2) continue;
    const opts = [n, ...others].map((x) => ({ x, r: rng() })).sort((a, b) => a.r - b.r).map((o) => o.x);
    const shown = n.muscles.slice(0, 3);
    const moves = shown.map((m) => shortText(m.attachments?.action ?? '', 70)).join('; ');
    const list = (x: Nerve): string => x.muscles.slice(0, 3).map(name).join(', ');
    out.push({
      id: 'derived-' + n.key.replace(/ /g, '-'), title: L(`Uitval na een letsel (${name(n.s)})`, `Loss after an injury (${name(n.s)})`), bloom: 'apply', objectiveIds: [], reviewed: false,
      source: L('Afgeleid uit de gegevens van de app, niet nagekeken', 'Derived from the data of the app, not reviewed'),
      stages: [{
        text: L(`Een patiënt kan na een letsel de volgende bewegingen niet goed meer uitvoeren: ${moves}.`, `After an injury a patient can no longer do these movements well: ${moves}.`),
        question: L('Welke zenuw is waarschijnlijk beschadigd?', 'Which nerve is probably damaged?'),
        options: opts.map((x) => name(x.s)),
        correct: opts.indexOf(n),
        why: opts.map((x) => (x === n
          ? L(`${name(x.s)} innerveert onder meer ${list(x)}.`, `${name(x.s)} supplies, among others, ${list(x)}.`)
          : L(`${name(x.s)} innerveert andere spieren, zoals ${list(x)}.`, `${name(x.s)} supplies other muscles, such as ${list(x)}.`))),
        view: { only: [n.s.id, ...shown.map((m) => m.id)], highlight: [n.s.id] },
      }],
    });
  }
  return out;
}

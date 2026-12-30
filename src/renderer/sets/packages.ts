// Study packages per body region (point 17 of the plan): worked out from the regions and structures that are already in the data. Pure.
// A region with enough structures is a package of its own; small regions of the same division are put together. Inside a package the structures
// go by layer (skeleton, joints, ligaments, muscles, nerves, vessels, organs), easy before hard, in steps of twenty.
import type { Bootstrap, Structure } from '../../shared/types';
import type { SrsCard } from '../../shared/quizModel';
import { slug } from '../viewer/regionIndex';

export const ORDER = ['skeleton', 'joints', 'ligaments', 'muscles', 'nerves', 'vessels', 'organs'];
const MIN_SIZE = 12, STEP = 20;
const RANK: Record<string, number> = { beginner: 0, intermediate: 1, expert: 2 };

export interface Stage { id: string; layer: string; part: number; ids: string[] }
export interface StudyPackage { id: string; title: string; latin: string; regionIds: string[]; structureIds: string[]; stages: Stage[] }

type Src = Pick<Bootstrap, 'layers' | 'regions'>;

function stagesOf(pkgId: string, list: Structure[]): Stage[] {
  const out: Stage[] = [];
  for (const layer of ORDER) {
    const inLayer = list.filter((s) => s.layer === layer).sort((a, b) => (RANK[a.difficulty] ?? 2) - (RANK[b.difficulty] ?? 2) || (a.latin < b.latin ? -1 : a.latin > b.latin ? 1 : 0));
    for (let i = 0, n = 1; i < inLayer.length; i += STEP, n++) out.push({ id: `${pkgId}/${layer}/${n}`, layer, part: n, ids: inLayer.slice(i, i + STEP).map((s) => s.id) });
  }
  return out;
}

export function buildPackages(boot: Src, lang: 'nl' | 'en'): StudyPackage[] {
  const byRegion = new Map<string, Structure[]>();
  for (const layer of boot.layers) {
    if (!ORDER.includes(layer.id)) continue;
    for (const s of layer.structures) {
      if (s.members) continue;
      const l = byRegion.get(s.region) ?? [];
      l.push(s);
      byRegion.set(s.region, l);
    }
  }
  const pkgs: StudyPackage[] = [];
  const smallByDivision = new Map<string, { latin: string; regions: string[]; list: Structure[] }>();
  for (const r of boot.regions) {
    const list = byRegion.get(r.id) ?? [];
    if (list.length === 0) continue;
    if (list.length >= MIN_SIZE) {
      const id = 'region:' + r.id;
      pkgs.push({ id, title: (lang === 'nl' ? r.dutch : r.english) || r.latin, latin: r.latin, regionIds: [r.id], structureIds: list.map((s) => s.id), stages: stagesOf(id, list) });
    } else {
      const k = slug(r.division);
      const d = smallByDivision.get(k) ?? { latin: r.division, regions: [], list: [] };
      d.regions.push(r.id); d.list.push(...list);
      smallByDivision.set(k, d);
    }
  }
  for (const [k, d] of smallByDivision) {
    if (d.list.length < MIN_SIZE) continue;
    const id = 'division:' + k;
    pkgs.push({ id, title: d.latin, latin: d.latin, regionIds: d.regions, structureIds: d.list.map((s) => s.id), stages: stagesOf(id, d.list) });
  }
  return pkgs.sort((a, b) => b.structureIds.length - a.structureIds.length);
}

export interface Status { total: number; learned: number; stable: number; due: number }

/** How much of a list of structures is learned, solid (interval of 21 days or more) and due. */
export function statusOf(ids: string[], learned: Record<string, number>, srs: Record<string, SrsCard>, now: number): Status {
  let l = 0, st = 0, d = 0;
  for (const id of ids) {
    if (learned[id]) l++;
    const c = srs[id];
    if (c && c.interval >= 21) st++;
    if (c && c.due <= now) d++;
  }
  return { total: ids.length, learned: l, stable: st, due: d };
}

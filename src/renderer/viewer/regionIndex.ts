// Pure anatomy index built from the JSON data: structures, regions, divisions and breadcrumbs.
import type { Bootstrap, Difficulty, Structure } from '../../shared/types';

export type FocusTarget =
  | { kind: 'body' }
  | { kind: 'division'; id: string }
  | { kind: 'region'; id: string }
  | { kind: 'structure'; id: string };

export interface Crumb { label: string; target: FocusTarget }
export interface RegionInfo { id: string; latin: string; dutch: string; english: string; division: string }
export interface DivisionInfo { id: string; latin: string; regionIds: string[] }

export const BODY_LABEL = 'Skeleton humanum';
const DIFF_RANK: Record<Difficulty, number> = { beginner: 0, intermediate: 1, expert: 2 };

export const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const difficultyAllowed = (d: Difficulty, max: Difficulty): boolean => DIFF_RANK[d] <= DIFF_RANK[max];

export const focusKey = (t: FocusTarget): string => (t.kind === 'body' ? 'body' : `${t.kind}:${t.id}`);

export class AnatomyIndex {
  readonly structures = new Map<string, Structure>();
  readonly regions = new Map<string, RegionInfo>();
  readonly divisions = new Map<string, DivisionInfo>();
  private readonly byRegion = new Map<string, Structure[]>();

  constructor(boot: Pick<Bootstrap, 'layers' | 'regions'>) {
    for (const r of boot.regions) {
      this.regions.set(r.id, r);
      const did = slug(r.division);
      let d = this.divisions.get(did);
      if (!d) { d = { id: did, latin: r.division, regionIds: [] }; this.divisions.set(did, d); }
      d.regionIds.push(r.id);
    }
    for (const layer of boot.layers) {
      for (const s of layer.structures) {
        this.structures.set(s.id, s);
        const list = this.byRegion.get(s.region) ?? [];
        list.push(s);
        this.byRegion.set(s.region, list);
      }
    }
  }

  structuresOfRegion(regionId: string): Structure[] { return this.byRegion.get(regionId) ?? []; }

  structuresOfTarget(t: FocusTarget): Structure[] {
    switch (t.kind) {
      case 'body': return [...this.structures.values()];
      case 'division': return (this.divisions.get(t.id)?.regionIds ?? []).flatMap((r) => this.structuresOfRegion(r));
      case 'region': return this.structuresOfRegion(t.id);
      default: { const s = this.structures.get(t.id); return s ? [s] : []; }
    }
  }

  /** Breadcrumb trail from the whole body down to the target. Latin names only. */
  crumbs(t: FocusTarget): Crumb[] {
    const trail: Crumb[] = [{ label: BODY_LABEL, target: { kind: 'body' } }];
    let regionId: string | null = null;
    if (t.kind === 'structure') regionId = this.structures.get(t.id)?.region ?? null;
    else if (t.kind === 'region') regionId = t.id;
    let divisionId: string | null = t.kind === 'division' ? t.id : null;
    if (regionId) {
      const r = this.regions.get(regionId);
      if (r) divisionId = slug(r.division);
    }
    if (divisionId) {
      const d = this.divisions.get(divisionId);
      if (d) trail.push({ label: d.latin, target: { kind: 'division', id: d.id } });
    }
    if (regionId) {
      const r = this.regions.get(regionId);
      if (r) trail.push({ label: r.latin, target: { kind: 'region', id: r.id } });
    }
    if (t.kind === 'structure') {
      const s = this.structures.get(t.id);
      if (s) trail.push({ label: s.latin + (s.side === 'midline' ? '' : ` (${s.side})`), target: t });
    }
    return trail;
  }
}

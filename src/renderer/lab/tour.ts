// Guided tour: a fixed sequence of camera stops (whole body, each division, each region that has structures).
import type { FocusTarget } from '../viewer/regionIndex';

export interface TourSource {
  divisions: Map<string, { id: string; regionIds: string[] }>;
  regions: Map<string, { id: string }>;
  structuresOfRegion(id: string): unknown[];
}

export interface TourStep { target: FocusTarget; ms: number }

export function buildTour(index: TourSource): TourStep[] {
  const steps: TourStep[] = [{ target: { kind: 'body' }, ms: 4500 }];
  for (const d of index.divisions.values()) {
    const regions = d.regionIds.filter((r) => index.regions.has(r) && index.structuresOfRegion(r).length > 0);
    if (regions.length === 0) continue;
    steps.push({ target: { kind: 'division', id: d.id }, ms: 4500 });
    for (const r of regions) steps.push({ target: { kind: 'region', id: r }, ms: 4000 });
  }
  return steps;
}

// Learning objectives (point 18 of the plan): which structures an objective is about, and how well they stick. Pure.
import type { Structure } from '../../shared/types';
import type { Objective } from '../../shared/studySet';

/** The structures an objective is about: the ones it names, plus everything in its region and/or layer when those are given. */
export function objectiveIds(o: Objective, structures: Structure[]): string[] {
  const out = new Set<string>(o.structureIds);
  if (o.region || o.layer) {
    for (const s of structures) {
      if (s.members) continue;
      if ((!o.region || s.region === o.region) && (!o.layer || s.layer === o.layer)) out.add(s.id);
    }
  }
  return [...out];
}

/** The kind of exercise that fits the level: remembering is identifying, understanding asks about origin, insertion, action and innervation (muscles only). */
export function exerciseMode(o: Objective, ids: string[], byId: Map<string, Structure>): 'attr' | 'identify' {
  if (o.bloom !== 'understand') return 'identify';
  return ids.some((id) => byId.get(id)?.layer === 'muscles') ? 'attr' : 'identify';
}

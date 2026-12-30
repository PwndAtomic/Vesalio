import type { Structure } from '../../shared/types';
import { normalize } from '../search/searchIndex';

/** Only use an explicit depth or a named anatomical plane. No geometry-based guess about muscle depth. */
export function musclePlane(s: Structure): number | undefined {
  if (s.layer !== 'muscles') return undefined;
  if (Number.isInteger(s.depthLevel) && s.depthLevel! >= 1) return s.depthLevel;
  const cat = normalize(s.category);
  if (/\b(superficial\w*|superficialis|oppervlakkig\w*)\b/.test(cat)) return 1;
  if (/\b(intermediate\w*|intermedi\w*|middelste)\b/.test(cat)) return 2;
  if (/\b(deep|profund\w*|diep\w*)\b/.test(cat)) return 3;
  // Well-known relative planes in named muscle groups; not a whole-body depth map.
  const name = normalize(s.latin);
  if (/^musculus (pectoralis major|trapezius|latissimus dorsi|gluteus maximus|rectus abdominis|obliquus externus abdominis|gastrocnemius|biceps brachii)\b/.test(name)) return 1;
  if (/^musculus (pectoralis minor|rhomboideus major|rhomboideus minor|gluteus medius|obliquus internus abdominis|soleus|brachialis)\b/.test(name)) return 2;
  if (/^musculus (gluteus minimus|transversus abdominis|tibialis posterior|flexor digitorum profundus|quadratus femoris)\b/.test(name)) return 3;
  return undefined;
}

export function dissectionLevels(structures: Structure[]): number[] {
  return [...new Set(structures.map(musclePlane).filter((n): n is number => n !== undefined))].sort((a, b) => a - b);
}

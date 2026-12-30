// Colours by tissue, so every kind of part is easy to recognise: bone ivory, muscle deep red, tendon pearl, ligament pale yellow,
// nerve yellow, artery bright red, vein blue, cartilage blue-grey, and an own colour for each organ. Each part keeps a slight shade of its own.
// The conventions stay; the shades were moved apart so that neighbours are still told apart with red-green and blue-yellow colour blindness (simulated with the Machado matrices,
// distance in CIELAB): muscle vs artery 10 -> 26 (worst case), bone vs tendon 6 -> 23, and the pale tissues are less washed out on the light background.
// Changed: bone e8dcc0 -> d9c7a0, cartilage b9d0e2 -> a9c4d8, tendon f0e6d2 -> d6dde3 (pearl-silver), ligament f2e6b0 -> ede0a0, muscle a8322c -> 92282a (darker, so lightness differs from the arteries), artery d1352c -> e5442f (brighter).
import * as THREE from 'three';
import type { LayerId, Structure } from '../../shared/types';
import { hash01 } from './materials';

type Rule = [RegExp, number];

const ORGANS: Rule[] = [
  [/hepar|liver/i, 0x8a3b2a], [/vesica biliaris|gallbladder|ductus (cysticus|choledochus|hepaticus)|bile duct/i, 0x5f9a3c], [/pancreas/i, 0xe0b878], [/splen|lien\b|spleen/i, 0x7a2f4a],
  [/\bren\b|renal|kidney|pelvis renalis|calyx/i, 0x8b3a35], [/glandula suprarenalis|suprarenal|adrenal/i, 0xe8b24a], [/thyroid|thyroidea|parathyroid/i, 0xb8643f], [/thymus/i, 0xe6d9a0],
  [/gaster|stomach|pylorus|cardia/i, 0xd98f86], [/duoden|jejun|ile(um|al)|intestinum tenue|small intestine/i, 0xe3a29a], [/colon|caecum|cecum|appendix|intestinum crassum|large intestine/i, 0xd49a8a],
  [/rectum|anus|anal/i, 0xc98578], [/oesophag|esophag/i, 0xd7807a], [/trachea|bronch|larynx|laryng/i, 0xc9dde8], [/pulmo|lung|lobus (superior|medius|inferior)/i, 0xe3a3a0],
  [/\blingua|tongue/i, 0xd96a6a], [/vesica urinaria|urinary bladder|bladder|urethra/i, 0xe0b080], [/ureter/i, 0xe8d58a], [/uterus|tuba uterina|vagina|cervix/i, 0xd9807f],
  [/ovarium|ovary/i, 0xe7c9a9], [/prostata|prostate|vesicula seminalis/i, 0xcaa07f], [/testis|epididym|ductus deferens|penis|scrot/i, 0xe8dcc4], [/tonsil|lymph|nodus|node|ganglion lymph/i, 0x7fc27f],
  [/bulbus oculi|eyeball|sclera|cornea|lens|lentis/i, 0xf4f4ef], [/auris|ear|cochlea|vestibul|tympan|ossicul/i, 0xd9c7a0], [/dens\b|dentes|tooth|teeth/i, 0xf4f1e6],
];
const BRAIN: Rule[] = [
  [/ventric/i, 0x8fb8e0], [/cerebell/i, 0xc9a59a], [/medulla spinalis|spinal cord|medulla oblongata|pons|mesenceph|trunc(us)? encephali|brainstem/i, 0xe6d6bd], [/substantia alba|white matter|corpus callosum|capsula|fornix|commissura|tractus|fasciculus/i, 0xefe6d6],
  [/meninges|dura|arachnoid|pia mater|tentorium|falx/i, 0xe8d3d0], [/gyrus|sulcus|lobus|cortex|cerebr|hemispher|insula|telenceph/i, 0xd7b3ad], [/thalam|hypothalam|nucleus|hippocamp|amygdal|striat|pallid|caudat|putamen/i, 0xc8a39c],
];

const pick = (rules: Rule[], text: string): number | null => { for (const [re, c] of rules) if (re.test(text)) return c; return null; };

/** The colour a structure gets, or null to keep the colour of its layer. */
export function tissueColor(layer: LayerId, s: Structure): number | null {
  const base = tissueColorBase(layer, s);
  const text = `${s.latin} ${s.category} ${s.dutchSynonyms.join(' ')}`;
  if (/bursa/i.test(text)) return 0xe0a07a;
  if (/vagina synovialis|tendon sheath|\bsheath/i.test(text)) return 0xa99bd1;
  if (/vesica biliaris|gallbladder|ductus (cysticus|choledochus|hepaticus)|bile duct/i.test(text)) return 0x8e9a3a;
  if (base === null) return null;
  switch (layer) {
    case 'skeleton': return base === 0xf4f1e6 || base === 0xb9d0e2 ? base : 0xc8ba9d;
    case 'joints': return base === 0xf2d98a || base === 0xe6cfc0 ? base : 0x9dbac6;
    case 'ligaments': return 0xaba08a;
    case 'muscles': return /^(tendo|tendines|tendin|aponeurosis|fascia|retinacul|raphe|linea alba|vagina|ligament)|\btendo\b|\baponeur/i.test(s.latin) ? 0xe3bbaf : 0xb05b5c;
    case 'nerves': return base === 0xf2d95c ? 0xc98508 : base;
    case 'vessels': return base === 0xd1352c ? 0xc53644 : base === 0x3b5bb8 ? 0x2f65aa : base === 0xcfe08a ? 0x5c8d5a : base;
    default: return base;
  }
}

function tissueColorBase(layer: LayerId, s: Structure): number | null {
  const text = `${s.latin} ${s.category} ${s.dutchSynonyms.join(' ')}`;
  switch (layer) {
    case 'skeleton': return /dens\b|dentes|tooth|teeth|incisiv|canin|molar/i.test(text) ? 0xf4f1e6 : /cartilag|costal|nasi|laryng|thyroid|cricoid|arytenoid|epiglott/i.test(text) ? 0xa9c4d8 : 0xd9c7a0;
    case 'joints':
      if (/nucleus pulposus/i.test(text)) return 0xf2d98a;
      if (/disc|discus|menisc|labrum|symphys|synchondr/i.test(text)) return 0x9fc3d6;
      if (/capsul/i.test(text)) return 0xe6cfc0;
      return 0xa9c4d8;
    case 'ligaments': return /membran/i.test(text) ? 0xe6dcc6 : 0xede0a0;
    case 'insertions': return /origin|origo/i.test(text) ? 0xff6f3c : 0xffa23a;
    case 'muscles':
      if (/bursa|vagina synovialis|tendon sheath|sheath/i.test(text)) return 0xe9e0a8;
      if (/tendo|tendin|aponeur|fascia|retinacul|raphe|linea alba|ligament|vagina/i.test(text)) return 0xd6dde3;
      return 0x92282a;
    case 'nerves': return pick(BRAIN, text) ?? 0xf2d95c;
    case 'vessels':
      if (/cor\b|heart|atrium|ventric|valv|auricul|septum|endocard|pericard/i.test(text)) return 0xb8403a;
      if (/lymph|ductus thoracicus|thoracic duct|trunc(us)? lymph/i.test(text)) return 0xcfe08a;
      if (/arteri|aorta|truncus (coeliac|brachiocephal|pulmonal)|trunk/i.test(text)) return 0xe5442f;
      return 0x3b5bb8;
    case 'skin': return 0xbd8d77;
    case 'organs': return pick(ORGANS, text) ?? 0xc97a70;
    default: return null;
  }
}

/** Paints an untextured material in its tissue colour (with a small shade of its own); textured model materials are left alone. */
export function applyTissue(mat: THREE.MeshStandardMaterial, layer: LayerId, s: Structure, force = false): void {
  if (mat.map && !force) return;
  if (force) { // Z-Anatomy files: textures, emission and glossy or see-through settings from Blender must not change the tissue colour
    mat.map = null; mat.emissiveMap = null; mat.alphaMap = null; mat.metalnessMap = null; mat.aoMap = null;
    mat.metalness = 0; mat.opacity = 1; mat.emissive.setRGB(0, 0, 0);
    const ph = mat as THREE.MeshPhysicalMaterial;
    if (ph.isMeshPhysicalMaterial) { ph.transmission = 0; ph.attenuationDistance = Infinity; ph.clearcoat = Math.min(ph.clearcoat, 0.12); ph.sheen = Math.min(ph.sheen, 0.2); ph.sheenColor.set(0x7a3a34); ph.iridescence = 0; ph.specularIntensity = Math.min(ph.specularIntensity, 0.6); }
    mat.roughness = Math.max(mat.roughness, 0.5);
  }
  const c = tissueColor(layer, s);
  if (c === null) return;
  const j = hash01(s.id + '~') - 0.5;
  mat.vertexColors = false;
  mat.color.set(c);
  mat.color.offsetHSL(j * 0.025, j * 0.1, j * 0.1);
  mat.needsUpdate = true;
}

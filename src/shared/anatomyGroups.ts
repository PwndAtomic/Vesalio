// Exclusive, terminology-based subdivisions of existing meshes. Unknown entries
// deliberately remain unclassified instead of guessing their anatomical identity.
import type { LayerId, Structure } from './types';
type Definition = { id: string; layers: LayerId[]; nl: string; en: string; pattern: RegExp };
export const anatomyGroups: Definition[] = [
  {id:'arteries',layers:['vessels'],nl:'Arteriën',en:'Arteries',pattern:/\b(arteria|arteriae|artery|arteries|aorta|arteriolae?|arterioles?)\b/i},
  {id:'veins',layers:['vessels'],nl:'Venen',en:'Veins',pattern:/\b(vena|venae|vein|veins|venulae?|venules?)\b/i},
  {id:'cardiac',layers:['vessels','organs'],nl:'Hart',en:'Heart',pattern:/\b(cor|heart|myocardium|endocardium|pericardium|atrium cordis|ventriculus cordis)\b/i},
  {id:'lymph',layers:['vessels','organs'],nl:'Lymfestelsel',en:'Lymphatic system',pattern:/lymph|lymf|ductus thoracicus|thoracic duct|\b(splen|lien|spleen|thymus|tonsilla|tonsil)\b/i},
  {id:'plexuses',layers:['nerves'],nl:'Zenuwplexussen',en:'Nerve plexuses',pattern:/\bplexus\b/i},
  {id:'central',layers:['nerves'],nl:'Centraal zenuwstelsel',en:'Central nervous system',pattern:/\b(brain|encephalon|cerebrum|cerebellum|medulla spinalis|spinal cord|pons|medulla oblongata|gyrus|sulcus|thalamus|hypothalamus|corpus callosum|cortex cerebri)\b/i},
  {id:'peripheral',layers:['nerves'],nl:'Perifere zenuwen',en:'Peripheral nerves',pattern:/\b(nervus|nervi|nerve|nerves|ganglion|radix nervi)\b/i},
  {id:'fascia',layers:['muscles','ligaments'],nl:'Fascia en retinacula',en:'Fascia and retinacula',pattern:/\b(fascia|fasciae|retinaculum|retinacula|aponeurosis|aponeuroses)\b/i},
  {id:'tendons',layers:['muscles','joints','ligaments','organs'],nl:'Pezen',en:'Tendons',pattern:/\b(tendo|tendines|tendon|tendons)\b/i},
  {id:'bursae',layers:['muscles','joints'],nl:'Slijmbeurzen en peesscheden',en:'Bursae and tendon sheaths',pattern:/\bbursa[e]?\b|tendon sheath|vagina synovialis/i},
  {id:'cartilage',layers:['skeleton','joints','organs'],nl:'Kraakbeen',en:'Cartilage',pattern:/\b(cartilago|cartilagines|cartilage)\b/i},
  {id:'discs',layers:['joints','ligaments','skeleton'],nl:'Disci en menisci',en:'Discs and menisci',pattern:/\b(discus|disc|disk|meniscus|menisci|labrum|nucleus pulposus|anulus fibrosus)\b/i},
  {id:'ligaments',layers:['joints','ligaments'],nl:'Ligamenten',en:'Ligaments',pattern:/\b(ligamentum|ligamenta|ligament|ligaments)\b/i},
  {id:'capsules',layers:['joints','ligaments'],nl:'Gewrichtskapsels',en:'Joint capsules',pattern:/capsula articularis|joint capsule/i},
  {id:'teeth',layers:['skeleton','organs'],nl:'Gebit',en:'Teeth',pattern:/\b(dens|dentes|tooth|teeth|incisor|molar|premolar)\b/i},
  {id:'respiratory',layers:['organs'],nl:'Ademhalingsstelsel',en:'Respiratory system',pattern:/\b(pulmo|pulmones|lung|lungs|trachea|bronchus|bronchi|larynx|pleura)\b/i},
  {id:'digestive',layers:['organs'],nl:'Spijsvertering',en:'Digestive system',pattern:/\b(hepar|liver|gaster|stomach|oesophagus|esophagus|duodenum|jejunum|ileum|colon|rectum|pancreas|gallbladder|intestinum|intestine|vesica biliaris)\b/i},
  {id:'urinary',layers:['organs'],nl:'Urinewegen',en:'Urinary system',pattern:/\b(ren|renes|kidney|kidneys|ureter|urethra|vesica urinaria|urinary bladder)\b/i},
  {id:'reproductive',layers:['organs'],nl:'Voortplantingsstelsel',en:'Reproductive system',pattern:/\b(uterus|ovarium|ovary|vagina|testis|testes|prostata|prostate|epididymis|penis|scrotum|tuba uterina)\b/i},
  {id:'endocrine',layers:['organs'],nl:'Endocriene organen',en:'Endocrine organs',pattern:/thyroidea|thyroid|parathyroid|suprarenal|adrenal|hypophysis|pituitary/i},
  {id:'senses',layers:['organs'],nl:'Zintuigen',en:'Sense organs',pattern:/\b(bulbus oculi|eyeball|cornea|sclera|cochlea|auris|tympanum|retina)\b/i},
  {id:'other',layers:['vessels','nerves','muscles','ligaments','joints','organs','skeleton'],nl:'Overige structuren',en:'Other structures',pattern:/.*/},
];
export function anatomyGroup(s: Structure): string | undefined {
  const name=[s.latin,s.dutch,...s.dutchSynonyms].join(' ');
  // Names take precedence over broad categories (e.g. arterial region around a vein).
  if (/tendon sheath|vagina synovialis/i.test(name) && ['muscles','joints'].includes(s.layer)) return 'bursae';
  return anatomyGroups.find(g=>g.layers.includes(s.layer)&&g.pattern.test(name))?.id;
}

// Exclusive, terminology-based subdivisions of existing meshes. Unknown entries
// deliberately remain unclassified instead of guessing their anatomical identity.
import { BODY_PARTS } from './bodyParts';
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
  // Z-Anatomy source categories (not inferred from mesh location).
  {id:'cranial-bones',layers:['skeleton'],nl:'Schedel en gehoorbeentjes',en:'Skull and auditory ossicles',pattern:/Ossa cranii|Ossicula auditus/i},
  {id:'spine',layers:['skeleton'],nl:'Wervelkolom',en:'Vertebral column',pattern:/Vertebrae|Columna vertebralis/i},
  {id:'ribs-sternum',layers:['skeleton'],nl:'Ribben en borstbeen',en:'Ribs and sternum',pattern:/Costae|Ossa thoracis/i},
  {id:'upper-bones',layers:['skeleton'],nl:'Botten bovenste lidmaat',en:'Upper limb bones',pattern:/Ossa.*membr[io].*superior/i},
  {id:'lower-bones',layers:['skeleton'],nl:'Botten onderste lidmaat',en:'Lower limb bones',pattern:/Ossa.*membr[io].*inferior|Ossa (tarsi|metatarsi|pedis)|Phalanges pedis/i},
  {id:'muscle-superficial',layers:['muscles'],nl:'Oppervlakkige spieren',en:'Superficial muscles',pattern:/superficialis|superficiales/i},
  {id:'muscle-deep',layers:['muscles'],nl:'Diepe spieren',en:'Deep muscles',pattern:/profunda|profundi|profundus|profundum/i},
  {id:'facial-muscles',layers:['muscles'],nl:'Gelaat en kauwspieren',en:'Facial and masticatory muscles',pattern:/Musculi faciales|Musculi masticatorii/i},
  {id:'eye-muscles',layers:['muscles'],nl:'Oogspieren',en:'Eye muscles',pattern:/Musculi externi bulbi oculi/i},
  {id:'neck-muscles',layers:['muscles'],nl:'Hals en strottenhoofd',en:'Neck and laryngeal muscles',pattern:/Musculi colli|Musculi laryngis/i},
  {id:'trunk-muscles',layers:['muscles'],nl:'Romp- en rugspieren',en:'Trunk and back muscles',pattern:/Musculi.*(thoracis|abdominis|dorsi)/i},
  {id:'upper-muscles',layers:['muscles'],nl:'Spieren bovenste lidmaat',en:'Upper limb muscles',pattern:/brachii|antebrachii|Musculi manus/i},
  {id:'lower-muscles',layers:['muscles'],nl:'Spieren onderste lidmaat',en:'Lower limb muscles',pattern:/femoris|cruris|Musculi pedis|Musculi glutei/i},
  {id:'pulmonary-arteries',layers:['vessels'],nl:'Longarteriën',en:'Pulmonary arteries',pattern:/^Arteriae pulmonales$/i},
  {id:'pulmonary-veins',layers:['vessels'],nl:'Longvenen',en:'Pulmonary veins',pattern:/^Venae pulmonales$/i},
  {id:'coronary-arteries',layers:['vessels'],nl:'Kransslagaders',en:'Coronary arteries',pattern:/^Arteriae cardiacae$/i},
  {id:'coronary-veins',layers:['vessels'],nl:'Hartvenen',en:'Cardiac veins',pattern:/^Venae cardiacae$/i},
  {id:'venous-sinuses',layers:['vessels'],nl:'Veneuze sinussen',en:'Venous sinuses',pattern:/Sinus durae matris/i},
  {id:'portal-veins',layers:['vessels'],nl:'Poortadersysteem',en:'Portal venous system',pattern:/vena[e]? portae hepatis/i},
  {id:'cranial-nerves',layers:['nerves'],nl:'Hersenzenuwen',en:'Cranial nerves',pattern:/Nervi craniales/i},
  {id:'spinal-nerves',layers:['nerves'],nl:'Spinale zenuwen',en:'Spinal nerves',pattern:/Nervi spinales/i},
  {id:'brachial-plexus',layers:['nerves'],nl:'Plexus brachialis',en:'Brachial plexus',pattern:/plexus brachialis/i},
  {id:'lumbar-plexus',layers:['nerves'],nl:'Plexus lumbalis',en:'Lumbar plexus',pattern:/plexus lumbalis/i},
  {id:'sacral-plexus',layers:['nerves'],nl:'Plexus sacralis',en:'Sacral plexus',pattern:/plexus sacralis/i},
  {id:'frontal-lobe',layers:['nerves'],nl:'Frontaalkwab',en:'Frontal lobe',pattern:/Lobus frontalis/i},
  {id:'parietal-lobe',layers:['nerves'],nl:'Pariëtaalkwab',en:'Parietal lobe',pattern:/Lobus parietalis/i},
  {id:'temporal-lobe',layers:['nerves'],nl:'Temporaalkwab',en:'Temporal lobe',pattern:/Lobus temporalis/i},
  {id:'occipital-lobe',layers:['nerves'],nl:'Occipitaalkwab',en:'Occipital lobe',pattern:/Lobus occipitalis/i},
  {id:'limbic-lobe',layers:['nerves'],nl:'Limbische kwab',en:'Limbic lobe',pattern:/Lobus limbicus/i},
  {id:'cerebellum',layers:['nerves'],nl:'Kleine hersenen',en:'Cerebellum',pattern:/Cerebellum/i},
  {id:'brainstem',layers:['nerves'],nl:'Hersenstam',en:'Brainstem',pattern:/Tru[n]?cus encephali|Mesencephalon|Pons|Medulla oblongata/i},
  {id:'diencephalon',layers:['nerves'],nl:'Tussenhersenen',en:'Diencephalon',pattern:/Diencephalon/i},
  {id:'spinal-cord',layers:['nerves'],nl:'Ruggenmerg',en:'Spinal cord',pattern:/medullae spinalis|Medulla spinalis/i},
  {id:'ocular',layers:['nerves'],nl:'Oog en traanapparaat',en:'Eye and lacrimal apparatus',pattern:/Bulbus oculi|Apparatus lacrimalis/i},
  {id:'lymph-nodes',layers:['organs'],nl:'Lymfeklieren',en:'Lymph nodes',pattern:/^Nodi /i},
  {id:'salivary',layers:['organs'],nl:'Speekselklieren',en:'Salivary glands',pattern:/Glandulae salivariae/i},
  {id:'bronchial-tree',layers:['organs'],nl:'Bronchiaalboom',en:'Bronchial tree',pattern:/^Bronchi$/i},
  {id:'large-bowel',layers:['organs'],nl:'Dikke darm',en:'Large bowel',pattern:/^Colon$/i},
  {id:'joint-upper',layers:['joints'],nl:'Gewrichten bovenste lidmaat',en:'Upper limb joints',pattern:/(Juncturae|Articulationes).*membr[io].*superior|Articulationes manus|cinguli pecoralis/i},
  {id:'joint-lower',layers:['joints'],nl:'Gewrichten onderste lidmaat',en:'Lower limb joints',pattern:/(Juncturae|Articulationes).*membr[io].*inferior|Articulatio (genus|coxae)|Articulationes.*pedis/i},
  {id:'joint-axial',layers:['joints'],nl:'Axiale gewrichten',en:'Axial joints',pattern:/Juncturae (thoracis|cranii|columnar vertebralis|laryngis)/i},
  {id:'ref-planes',layers:['reference'],nl:'Referentievlakken',en:'Reference planes',pattern:/^Planum|^Plana/i},
  {id:'ref-lines',layers:['reference'],nl:'Referentielijnen',en:'Reference lines',pattern:/^Linea|^Lineae/i},
  {id:'ref-motion',layers:['reference'],nl:'Bewegingen en richtingen',en:'Movements and directions',pattern:/Abductio|Adductio|Circumductio|Rotatio|Flexio|Extensio|Pronatio|Supinatio|Dorsalis|Ventralis|Cranialis|Caudalis/i},
  {id:'part-caput',layers:['insertions','bodyregions','ligaments'],nl:'Hoofd',en:'Head',pattern:/^$/},
  {id:'part-collum',layers:['insertions','bodyregions','ligaments'],nl:'Hals',en:'Neck',pattern:/^$/},
  {id:'part-thorax',layers:['insertions','bodyregions','ligaments'],nl:'Borstkas',en:'Thorax',pattern:/^$/},
  {id:'part-abdomen',layers:['insertions','bodyregions','ligaments'],nl:'Buik',en:'Abdomen',pattern:/^$/},
  {id:'part-pelvis',layers:['insertions','bodyregions','ligaments'],nl:'Bekken',en:'Pelvis',pattern:/^$/},
  {id:'part-membrum-superius',layers:['insertions','bodyregions','ligaments'],nl:'Bovenste lidmaat',en:'Upper limb',pattern:/^$/},
  {id:'part-membrum-inferius',layers:['insertions','bodyregions','ligaments'],nl:'Onderste lidmaat',en:'Lower limb',pattern:/^$/},
  ...BODY_PARTS.flatMap(part=>['arteries','veins'].map((type):Definition=>({
    id:type+'-'+part.id,layers:['vessels'],nl:(type==='arteries'?'Arteriën':'Venen')+' · '+part.dutch,
    en:(type==='arteries'?'Arteries':'Veins')+' · '+part.english,pattern:/(?!)/,
  }))),
  {id:'other',layers:['vessels','nerves','muscles','ligaments','joints','organs','skeleton','reference','insertions','bodyregions'],nl:'Overige structuren',en:'Other structures',pattern:/.*/},
];
const fineGroups=anatomyGroups.slice(anatomyGroups.findIndex(g=>g.id==='cranial-bones'),-1).filter(g=>!g.id.startsWith('part-'));
export function anatomyGroup(s: Structure): string | undefined {
  const name=[s.latin,s.dutch,...s.dutchSynonyms].join(' ');
  // Keep tissue types separate, then use the existing Z-Anatomy category metadata.
  const category=s.category ?? '';
  if(['insertions','bodyregions','ligaments'].includes(s.layer)&&s.bodyPart){
    const region='part-'+s.bodyPart;if(anatomyGroups.some(g=>g.id===region&&g.layers.includes(s.layer)))return region;
  }
  if (s.layer==='muscles') {
    const tissue=anatomyGroups.filter(g=>['bursae','fascia','tendons'].includes(g.id)).find(g=>g.pattern.test(name)||g.pattern.test(category));
    if (/tendon sheath|vagina synovialis/i.test(name)) return 'bursae';
    if(tissue)return tissue.id;
  }
  if(s.layer==='skeleton'){
    const tissue=anatomyGroups.find(g=>['cartilage','teeth'].includes(g.id)&&g.layers.includes(s.layer)&&(g.pattern.test(name)||g.pattern.test(category)));
    if(tissue)return tissue.id;
  }
  if(s.layer==='joints'){
    const tissue=anatomyGroups.find(g=>['discs','cartilage','capsules','ligaments'].includes(g.id)&&g.layers.includes(s.layer)&&g.pattern.test(name));if(tissue)return tissue.id;
  }
  const exact=fineGroups.find(g=>g.layers.includes(s.layer)&&g.pattern.test(s.layer==='reference'?name:category));
  if(exact)return exact.id;
  // Broad source categories also classify small branches and unnamed lymph nodes.
  const broad: Record<string,string> = {
    'Arteriae systematicae':'arteries','Venae systemicae':'veins','Bifurcation aortae':'arteries','Aorta':'arteries',
    'Complexus valvularis cordis':'cardiac','Cor':'cardiac','Systema digestorium':'digestive','Systema urinarium':'urinary',
    'Systema respiratorium':'respiratory','Glandulae endocrinae':'endocrine','Organa genitalia masculina interna':'reproductive','Organa genitalia feminina interna':'reproductive'
  };
  if(s.layer==='vessels' && s.bodyPart && (broad[category]==='arteries'||broad[category]==='veins') &&
    BODY_PARTS.some(p=>p.id===s.bodyPart))return broad[category]+'-'+s.bodyPart;
  if(broad[category]&&anatomyGroups.some(g=>g.id===broad[category]&&g.layers.includes(s.layer)))return broad[category];
  return anatomyGroups.find(g=>!g.id.startsWith('part-')&&g.layers.includes(s.layer)&&g.pattern.test(name))?.id;
}

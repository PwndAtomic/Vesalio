// Original bilingual study summaries, based on the linked NCI SEER training sections.
// No NCI graphics are copied. The NCI does not endorse this translation and no endorsement by NCI should be inferred.
import type { Structure, LocalizedText } from '../../shared/types';
export interface StudyFact { names: string[]; topic: string; url: string; title: string; answer: LocalizedText }
const root = 'https://training.seer.cancer.gov/anatomy/';
const sections = {
 skeletal: ['skeletal/review.html','Review: Introduction to the Skeletal System'],
 lymph: ['lymphatic/components/nodes.html','Lymph Nodes'],
 heart: ['cardiovascular/heart/structure.html','Structure of the Heart'],
 vessels: ['cardiovascular/review.html','Review: Introduction to the Cardiovascular System'],
 urinary: ['urinary/review.html','Review: Introduction to the Urinary System'],
 ureter: ['urinary/components/ureters.html','Ureters'],
 lung: ['respiratory/passages/bronchi.html','Bronchi, Bronchial Tree, & Lungs'],
 intestine: ['digestive/regions/intestine.html','Small & Large Intestine'],
 nerve: ['nervous/','Introduction to the Nervous System'],
};
type Section = keyof typeof sections;
const f = (names: string, section: Section, nl: string, en: string): StudyFact => ({names:names.split('|'),topic:'function',url:root+sections[section][0],title:sections[section][1],answer:{nl,en}});
export const studyFacts: StudyFact[] = [
 {names:['cutis','skin','huid'],topic:'function',url:'https://training.seer.cancer.gov/melanoma/anatomy/',title:'Anatomy of the Skin',answer:{nl:'Vormt een beschermende barrière, helpt de lichaamstemperatuur regelen en neemt gevoelsprikkels waar.',en:'Provides a protective barrier, helps control body temperature and detects sensory stimuli.'}},
 f('skeleton|systema skeletale|skelet','skeletal','Ondersteunt en beschermt het lichaam; botten dragen bij aan beweging, mineraalopslag en de vorming van bloedcellen.','Supports and protects the body; bones contribute to movement, mineral storage and blood cell formation.'),
 f('nodus lymphaticus|lymph node|lymfeklier','lymph','Filtert lymfe voordat die terugkeert naar het bloed en bevat immuuncellen.','Filters lymph before its return to the bloodstream and contains immune cells.'),

 f('cor|heart','heart','Het hart pompt bloed door de longcirculatie en de lichaamscirculatie.','The heart drives both pulmonary and systemic blood flow.'),
 f('atrium dextrum|right atrium','heart','Ontvangt veneus bloed uit de lichaamscirculatie en geeft het door aan de rechterventrikel.','Receives systemic venous blood and passes it into the right ventricle.'),
 f('atrium sinistrum|left atrium','heart','Ontvangt bloed uit de longvenen en geeft het door aan de linkerventrikel.','Receives blood from the pulmonary veins and passes it into the left ventricle.'),
 f('ventriculus dexter|right ventricle','heart','Pompt bloed naar de longcirculatie.','Pumps blood into the pulmonary circulation.'),
 f('ventriculus sinister|left ventricle','heart','Pompt bloed via de aorta naar de lichaamscirculatie.','Pumps blood through the aorta into the systemic circulation.'),
 f('myocardium','heart','Contractiele middelste laag van de hartwand.','Contractile middle layer of the cardiac wall.'),
 f('epicardium','heart','Buitenste laag van de hartwand; het viscerale blad van het sereuze pericard.','Outer cardiac wall layer; the visceral layer of the serous pericardium.'),
 f('endocardium','heart','Bekleedt de binnenzijde van de hartkamers.','Lines the internal surfaces of the heart chambers.'),
 f('pericardium','heart','Omgeeft het hart als een beschermende zak.','Surrounds the heart within a protective sac.'),
 f('valva aortae|aortic valve','heart','Ligt tussen de linkerventrikel en de aorta en voorkomt terugstroom naar de ventrikel.','Separates the left ventricle and aorta and prevents backward flow into the ventricle.'),
 f('valva tricuspidalis|tricuspid valve','heart','Scheidt het rechteratrium van de rechterventrikel.','Separates the right atrium from the right ventricle.'),
 f('valva mitralis|mitral valve|valva bicuspidalis','heart','Scheidt het linkeratrium van de linkerventrikel.','Separates the left atrium from the left ventricle.'),
 f('valva trunci pulmonalis|pulmonary valve','heart','Voorkomt terugstroom uit de longslagaderstam naar de rechterventrikel.','Prevents backflow from the pulmonary trunk into the right ventricle.'),
 f('arteria coronaria dextra|right coronary artery|arteria coronaria sinistra|left coronary artery','heart','Voorziet het hartspierweefsel van bloed.','Supplies blood to cardiac muscle.'),
 f('sinus coronarius|coronary sinus','heart','Verzamelt bloed uit veel hartvenen en mondt uit in het rechteratrium.','Collects blood from many cardiac veins and opens into the right atrium.'),
 f('pulmonary artery|arteria pulmonalis|truncus pulmonalis|pulmonary trunk','vessels','Voert bloed vanuit de rechterventrikel naar de longen.','Carries blood towards the lungs from the right ventricle.'),
 f('pulmonary vein|vena pulmonalis|pulmonary veins|venae pulmonales','vessels','Voert bloed van de longen naar het linkeratrium.','Carries blood from the lungs to the left atrium.'),
 f('ren|kidney','urinary','Vormt urine en helpt de water-, elektrolyten- en zuur-basebalans te regelen.','Forms urine and helps regulate water, electrolytes and acid–base balance.'),
 f('pelvis renalis|renal pelvis','urinary','Verzamelt urine voordat die naar de ureter stroomt.','Collects urine before it enters the ureter.'),
 f('nephron','urinary','Functionele eenheid van de nier; bestaat uit een nierlichaampje en nierbuisje.','Functional unit of the kidney, comprising a renal corpuscle and tubule.'),
 f('ureter','ureter','Vervoert urine naar de blaas door peristaltische contracties.','Propels urine towards the bladder through peristaltic contractions.'),
 f('vesica urinaria|urinary bladder','urinary','Slaat urine tijdelijk op.','Temporarily stores urine.'),
 f('urethra','urinary','Voert urine uit de blaas naar buiten.','Conducts urine out of the bladder.'),
 f('pulmo|lung','lung','Hier vindt de gasuitwisseling tussen lucht en bloed plaats.','Site of gas exchange between air and blood.'),
 f('alveolus pulmonis|pulmonary alveolus|alveolus of lung','lung','Dunne wand maakt diffusie van zuurstof en koolstofdioxide mogelijk.','Its thin wall allows diffusion of oxygen and carbon dioxide.'),
 f('bronchus|bronchus principalis|main bronchus','lung','Geleidt lucht naar de vertakkingen van de bronchiaalboom.','Conducts air towards the branches of the bronchial tree.'),
 f('pleura','lung','Dubbele sereuze membraan rond de long.','Double-layered serous membrane surrounding the lung.'),
 f('intestinum tenue|small intestine','intestine','Voltooit een groot deel van de vertering en neemt voedingsstoffen op.','Completes much of digestion and absorbs nutrients.'),
 f('duodenum','intestine','Eerste deel van de dunne darm, gevolgd door het jejunum.','First segment of the small intestine, followed by the jejunum.'),
 f('jejunum','intestine','Middelste deel van de dunne darm, tussen duodenum en ileum.','Middle segment of the small intestine, between the duodenum and ileum.'),
 f('ileum','intestine','Laatste deel van de dunne darm; eindigt bij de overgang naar de dikke darm.','Final segment of the small intestine, ending at the ileocecal junction.'),
 f('intestinum crassum|large intestine','intestine','Neemt onder meer water en elektrolyten op en verwerkt darminhoud tot feces.','Absorbs water and electrolytes and processes intestinal contents into feces.'),
 f('rectum','intestine','Verbindt het sigmoïd met het anale kanaal.','Connects the sigmoid colon to the anal canal.'),
 f('encephalon|brain','nerve','Integreert informatie en draagt bij aan gedrag, leren en geheugen.','Integrates information and supports behavior, learning and memory.'),
 f('medulla spinalis|spinal cord','nerve','Onderdeel van het centrale zenuwstelsel dat signalen geleidt en reflexen verwerkt.','Part of the central nervous system that conducts signals and participates in reflexes.'),
];
export const normTerm = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const byName = new Map<string,StudyFact>();
for(const fact of studyFacts) for(const name of fact.names) byName.set(normTerm(name),fact);
export function structureNames(s: Structure): string[] {
 const names = [s.latin,s.dutch,...s.dutchSynonyms].map(normTerm).filter(Boolean);
 // Only strip a terminal side word when it agrees with the model's side; do not strip anatomical qualifiers.
 if(s.side!=='midline') {
  const re=s.side==='dexter'?/ (dexter|dextra|dextrum|right)$/:/ (sinister|sinistra|sinistrum|left)$/;
  for(const name of [...names]) if(re.test(name)) names.push(name.replace(re,''));
 }
 return [...new Set(names)];
}
export function factFor(s: Structure): StudyFact | undefined {
 for (const n of structureNames(s)) { const v=byName.get(n); if(v)return v; }
 return undefined;
}
export const NCI_CREDIT='Adapted from the National Cancer Institute (NIH), SEER Training Modules. The National Cancer Institute (NCI) does not endorse this translation and no endorsement by NCI should be inferred.';

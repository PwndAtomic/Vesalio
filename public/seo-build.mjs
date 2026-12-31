// Public HTML study guides, generated for each deployment without requiring WebGL or JS.
// Canonical URLs deliberately use one official site, even when assets use a different host.
import fs from 'node:fs';
import path from 'node:path';
import { prepareStructureSeo } from './seo-structures.mjs';

const BRAND = 'Anatavio';
const DEFAULT_CANONICAL = 'https://pwndatomic.github.io/Vesalio/';
const escape = s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const json = x => JSON.stringify(x).replace(/</g,'\\u003c');

// Search terms people really use, per language. Shown as a visible "related terms" line, in the keywords meta tag and in the structured data.
const HOME_KW = {
  en:['3D anatomy','free 3D anatomy atlas','human anatomy 3D','interactive anatomy atlas','anatomy quiz','anatomy flashcards','learn anatomy online','anatomy for students','Latin anatomy terms','open source anatomy atlas','bones muscles nerves vessels organs','anatomy study app'],
  nl:['3D anatomie','gratis 3D anatomieatlas','menselijk lichaam 3D','interactieve anatomieatlas','anatomie quiz','anatomie flashcards','anatomie leren','anatomie voor studenten','Latijnse anatomische termen','anatomie app','botten spieren zenuwen bloedvaten organen','anatomie studeren']
};

const topics = [
  {
    id:'atlas', en:'learn/', nl:'nl/anatomie/', title:{en:'Free 3D anatomy atlas for students',nl:'Gratis 3D anatomieatlas voor studenten'},
    desc:{en:'Study human anatomy with interactive 3D models, anatomy quizzes and flashcards in your browser. Learn bones, muscles, nerves and more with Anatavio.',nl:'Leer menselijke anatomie met interactieve 3D-modellen, anatomiequizzen en flashcards. Bestudeer botten, spieren, zenuwen en meer met Anatavio.'},
    intro:{en:'Anatavio combines an interactive human anatomy viewer with a study workspace. Explore structures by body system or region, search Latin, English and Dutch anatomy terms, and build your own study routine.',nl:'Anatavio combineert een interactieve anatomische 3D-viewer met een studieomgeving. Verken structuren per lichaamsstelsel of regio, zoek in Latijn, Engels en Nederlands en bouw je eigen studieroutine op.'},
    steps:{en:['Start with the skeleton to orient yourself.','Turn on muscles, nerves and vessels one system at a time.','Select a structure to inspect its name, available information and anatomical relationships.','Use quizzes and flashcards to practise active recall.'],nl:['Begin met het skelet om je te oriënteren.','Schakel spieren, zenuwen en vaten één voor één in.','Selecteer een structuur om de naam, beschikbare informatie en anatomische relaties te bekijken.','Gebruik quizzen en flashcards om actief te oefenen.']},
    kw:HOME_KW,
    examples:[]
  },
  {
    id:'skeleton', en:'learn/skeletal-system/', nl:'nl/anatomie/skelet/', title:{en:'Human skeleton in 3D – study bones and joints',nl:'Menselijk skelet in 3D – leer botten en gewrichten'},
    desc:{en:'Explore bones and joints in an interactive human skeleton. Find anatomical landmarks, rotate structures and practise bone identification.',nl:'Verken botten en gewrichten in een interactief 3D-skelet. Zoek anatomische oriëntatiepunten, draai structuren en oefen botidentificatie.'},
    intro:{en:'Osteology starts with orientation. Use the skeleton as a reference, then inspect individual bones and their landmarks from several viewing angles. The atlas can help you connect a bone name to its place in the body.',nl:'Osteologie begint bij oriëntatie. Gebruik het skelet als referentie en bekijk afzonderlijke botten en hun oriëntatiepunten vanuit verschillende richtingen. Zo koppel je een botnaam aan de plaats in het lichaam.'},
    steps:{en:['Choose the skeleton preset and rotate to anterior and posterior views.','Find a bone by its anatomical or everyday name.','Focus on the structure and inspect the available landmarks.','Hide the labels and recall the name before revealing it.'],nl:['Kies het skelet en draai naar voor- en achteraanzicht.','Zoek een bot op anatomische naam of gewone benaming.','Focus op de structuur en bekijk beschikbare oriëntatiepunten.','Verberg de labels en probeer de naam zelf te herinneren.']},
    kw:{
      en:['human skeleton 3D','skeleton anatomy','bones of the human body','bone names','osteology','skull anatomy','spine vertebrae','ribs and sternum','collarbone clavicle','shoulder blade scapula','thigh bone femur','shin bone tibia','kneecap patella','206 bones'],
      nl:['menselijk skelet 3D','skelet anatomie','botten van het menselijk lichaam','botnamen','osteologie','schedel anatomie','wervelkolom wervels','ribben en borstbeen','sleutelbeen','schouderblad','dijbeen','scheenbeen','knieschijf','206 botten']
    },
    examples:[['skeleton','clavicula','Clavicle','Sleutelbeen'],['skeleton','scapula','Scapula','Schouderblad'],['skeleton','humerus','Humerus','Opperarmbeen'],['skeleton','femur','Femur','Dijbeen'],['skeleton','patella','Patella','Knieschijf'],['skeleton','tibia','Tibia','Scheenbeen'],['skeleton','radius','Radius','Spaakbeen'],['skeleton','ulna','Ulna','Ellepijp']]
  },
  {
    id:'joints', en:'learn/joints/', nl:'nl/anatomie/gewrichten/', title:{en:'Human joints in 3D – study knee, hip and other articulations',nl:'Menselijke gewrichten in 3D – leer knie, heup en andere articulaties'},
    desc:{en:'Study the joints of the human body in 3D. Compare the knee and hip joint, see which bones meet and practise the Latin names of articulations.',nl:'Bestudeer de gewrichten van het menselijk lichaam in 3D. Vergelijk het kniegewricht en heupgewricht, zie welke botten samenkomen en oefen de Latijnse namen van articulaties.'},
    intro:{en:'Arthrology is easier when you can see which bones form a joint and how the surrounding structures sit around it. Start from the skeleton, then open the guide of a single joint and rotate it from several sides.',nl:'Artrologie is makkelijker als je ziet welke botten een gewricht vormen en hoe de omliggende structuren eromheen liggen. Begin bij het skelet, open daarna de gids van één gewricht en draai het vanuit verschillende kanten.'},
    steps:{en:['Show the skeleton and find the region of the joint.','Open the guide of the knee joint or the hip joint.','Name the bones that meet in the joint before you open the information.','Test yourself with the quiz and come back to the joints you missed.'],nl:['Toon het skelet en zoek de regio van het gewricht.','Open de gids van het kniegewricht of het heupgewricht.','Benoem de botten die samenkomen in het gewricht voordat je de informatie opent.','Test jezelf met de quiz en kom terug op de gewrichten die je miste.']},
    kw:{
      en:['joints anatomy','knee joint anatomy','hip joint anatomy','shoulder joint','articulations','arthrology','synovial joint','which bones form the knee','Latin joint names'],
      nl:['gewrichten anatomie','kniegewricht anatomie','heupgewricht anatomie','schoudergewricht','articulaties','artrologie','synoviaal gewricht','welke botten vormen de knie','Latijnse gewrichtsnamen']
    },
    examples:[]
  },
  {
    id:'muscles', en:'learn/muscular-system/', nl:'nl/anatomie/spieren/', title:{en:'Muscle anatomy in 3D – study the muscular system',nl:'Spieranatomie in 3D – leer het spierstelsel'},
    desc:{en:'Study muscle anatomy with an interactive 3D atlas. Explore muscle position, attachments and available innervation information.',nl:'Bestudeer spieren in een interactieve 3D-atlas. Verken hun ligging, aanhechtingen en beschikbare innervatiegegevens.'},
    intro:{en:'A useful muscle study sequence is to identify the structure on the body, compare it with its neighbours, then recall its attachments and function using your course material. Anatavio lets you isolate and peel classified muscle planes.',nl:'Een nuttige studiemethode is eerst de spier op het lichaam identificeren, vervolgens de positie vergelijken met omliggende spieren en daarna aanhechtingen en functie oefenen met je cursus. Anatavio laat je spieren isoleren en geclassificeerde spierlagen verwijderen.'},
    steps:{en:['Enable muscles and select a body region.','Select one muscle and inspect its 3D position.','Open available attachment and innervation details.','Use layer-by-layer dissection where depth information is available.'],nl:['Schakel spieren in en selecteer een lichaamsregio.','Selecteer een spier en bekijk de 3D-ligging.','Open beschikbare gegevens over aanhechtingen en innervatie.','Gebruik laag-voor-laagdissectie waar dieptegegevens beschikbaar zijn.']},
    kw:{
      en:['muscle anatomy 3D','muscular system','muscles of the human body','muscle names','muscle origin insertion','biceps brachii','deltoid','pectoralis major','gluteus maximus','trapezius','calf muscle gastrocnemius','myology'],
      nl:['spieranatomie 3D','spierstelsel','spieren van het menselijk lichaam','spiernamen','spier origo insertie','biceps','deltaspier','grote borstspier','grote bilspier','monnikskapspier','kuitspier','myologie']
    },
    examples:[['muscles','musculus biceps brachii','Biceps brachii','Biceps brachii'],['muscles','musculus triceps brachii','Triceps brachii','Triceps brachii'],['muscles','musculus deltoideus','Deltoid','Deltaspier'],['muscles','musculus pectoralis major','Pectoralis major','Grote borstspier'],['muscles','musculus gluteus maximus','Gluteus maximus','Grote bilspier'],['muscles','musculus trapezius','Trapezius','Monnikskapspier'],['muscles','musculus gastrocnemius','Gastrocnemius','Kuitspier']]
  },
  {
    id:'nerves', en:'learn/nervous-system/', nl:'nl/anatomie/zenuwstelsel/', title:{en:'Nervous system and nerve anatomy in 3D',nl:'Zenuwstelsel en zenuwanatomie in 3D'},
    desc:{en:'Explore peripheral nerves and anatomical nerve maps. Follow documented relationships and practise identifying nerve structures.',nl:'Verken perifere zenuwen en anatomische zenuwkaarten. Volg vastgelegde relaties en oefen zenuwidentificatie.'},
    intro:{en:'Use the nervous system layer to examine nerve position relative to muscles and bones. Nerve maps and recorded relationships provide study context where available. They are educational and may not cover an entire pathway.',nl:'Gebruik de zenuwlaag om zenuwen te bekijken ten opzichte van spieren en botten. Zenuwkaarten en vastgelegde relaties geven studiecontext waar gegevens beschikbaar zijn. Ze zijn educatief en dekken niet noodzakelijk een volledige baan.'},
    steps:{en:['Turn on nerves and select a region.','Search for a named nerve and focus on it.','Compare the left and right sides where available.','Open the relationships panel or nerve maps to study documented connections.'],nl:['Schakel zenuwen in en kies een regio.','Zoek een zenuw op naam en focus erop.','Vergelijk links en rechts waar mogelijk.','Open relaties of zenuwkaarten om vastgelegde verbindingen te bestuderen.']},
    kw:{
      en:['nerve anatomy 3D','nervous system anatomy','peripheral nerves','nerve names','median nerve','ulnar nerve','radial nerve','sciatic nerve','femoral nerve','brachial plexus','neuroanatomy','nerve map'],
      nl:['zenuwanatomie 3D','zenuwstelsel anatomie','perifere zenuwen','zenuwnamen','nervus medianus','nervus ulnaris','nervus radialis','nervus ischiadicus','nervus femoralis','plexus brachialis','neuro-anatomie','zenuwkaart']
    },
    examples:[['nerves','nervus medianus','Median nerve','Nervus medianus'],['nerves','nervus ulnaris','Ulnar nerve','Nervus ulnaris'],['nerves','nervus radialis','Radial nerve','Nervus radialis'],['nerves','nervus ischiadicus','Sciatic nerve','Nervus ischiadicus'],['nerves','nervus femoralis','Femoral nerve','Nervus femoralis']]
  },
  {
    id:'vessels', en:'learn/blood-vessels/', nl:'nl/anatomie/bloedvaten/', title:{en:'Arteries and veins – 3D blood vessel anatomy',nl:'Slagaders en aders – 3D-anatomie van bloedvaten'},
    desc:{en:'Explore arteries and veins in a 3D anatomy viewer, compare vessel locations and follow recorded anatomical connections.',nl:'Verken slagaders en aders in een anatomische 3D-viewer, vergelijk hun ligging en volg vastgelegde verbindingen.'},
    intro:{en:'Study the vascular layer with or without the skeleton and muscles visible. It can help you locate named vessels in the body and examine how recorded branches and continuations relate to each other.',nl:'Bestudeer de vaatlaag met of zonder het skelet en de spieren in beeld. Je kunt bloedvaten in het lichaam lokaliseren en beschikbare vertakkingen en voortzettingen bekijken.'},
    steps:{en:['Enable the vessels layer.','Find a named artery or vein using search.','Isolate a structure or compare it with neighbouring anatomy.','Use path tracing when documented relationships and model matches exist.'],nl:['Schakel de vaatlaag in.','Zoek een slagader of ader op naam.','Isoleer een structuur of vergelijk deze met omliggende anatomie.','Gebruik baanvolging wanneer vastgelegde relaties en passende modellen beschikbaar zijn.']},
    kw:{
      en:['blood vessels anatomy 3D','arteries and veins','circulatory system anatomy','vascular anatomy','aorta','femoral artery','radial artery','inferior vena cava','superior vena cava','artery names','vein names'],
      nl:['bloedvaten anatomie 3D','slagaders en aders','bloedsomloop anatomie','vaatstelsel anatomie','aorta','arteria femoralis','arteria radialis','onderste holle ader','bovenste holle ader','slagadernamen','adernamen']
    },
    examples:[['vessels','aorta','Aorta','Aorta'],['vessels','arteria femoralis','Femoral artery','Arteria femoralis'],['vessels','arteria radialis','Radial artery','Arteria radialis'],['vessels','vena cava inferior','Inferior vena cava','Onderste holle ader'],['vessels','vena cava superior','Superior vena cava','Bovenste holle ader']]
  },
  {
    id:'organs', en:'learn/organs/', nl:'nl/anatomie/organen/',
    title:{en:'Human organs in 3D – interactive anatomy atlas',nl:'Menselijke organen in 3D – interactieve anatomieatlas'},
    desc:{en:'Explore the position of the liver, kidneys, spleen and bladder in the free Anatavio 3D anatomy atlas.',nl:'Bekijk de ligging van de lever, nieren, milt en blaas in de gratis anatomieatlas van Anatavio.'},
    intro:{en:'Start with the skeleton as a reference, then turn on the organ layer. Use the ribs and pelvis to orient yourself before hiding surrounding structures to inspect an organ from several angles.',nl:'Begin met het skelet als referentie en schakel de orgaanlaag in. Oriënteer je met de ribben en het bekken. Verberg vervolgens omliggende structuren om een orgaan vanuit verschillende hoeken te bekijken.'},
    steps:{en:['Find the liver and rotate the torso to compare the front and back views.','Find both kidneys and compare their positions relative to the spine.','Locate the spleen, then use the pelvis as a reference to find the bladder.','Try naming each organ before opening its information panel.'],nl:['Zoek de lever en draai de romp om het voor- en achteraanzicht te vergelijken.','Zoek beide nieren en vergelijk hun ligging ten opzichte van de wervelkolom.','Zoek de milt en gebruik daarna het bekken als referentie om de blaas te vinden.','Probeer elk orgaan te benoemen voordat je het infopaneel opent.']},
    kw:{
      en:['human organs 3D','organ anatomy','internal organs','where is the liver','where are the kidneys','spleen location','urinary bladder anatomy','organ positions in the body','visceral anatomy','abdominal organs'],
      nl:['menselijke organen 3D','orgaananatomie','inwendige organen','waar ligt de lever','waar liggen de nieren','ligging van de milt','urineblaas anatomie','ligging van organen','viscerale anatomie','buikorganen']
    },
    examples:[['organs','hepar','Liver','Lever'],['organs','ren','Kidney','Nier'],['organs','lien','Spleen','Milt'],['organs','vesica urinaria','Urinary bladder','Urineblaas']]
  },
  {
    id:'quiz', en:'learn/anatomy-quiz/', nl:'nl/anatomie/quiz/', title:{en:'Free anatomy quizzes and flashcards',nl:'Gratis anatomiequiz en flashcards'},
    desc:{en:'Practise anatomy with interactive identification questions, flashcards and review tools. Study at your own pace with Anatavio.',nl:'Oefen anatomie met interactieve identificatievragen, flashcards en herhaling. Studeer op je eigen tempo met Anatavio.'},
    intro:{en:'Active recall is a practical way to study anatomical names. Begin by exploring a region in 3D, then test yourself with questions and return to the structures you found difficult.',nl:'Actieve herinnering is een praktische manier om anatomische namen te oefenen. Verken eerst een regio in 3D, test jezelf vervolgens met vragen en herhaal de structuren die je moeilijk vond.'},
    steps:{en:['Choose a body system or study region.','Inspect its structures in the atlas.','Open Quiz or Flashcards from the study menu.','Review missed questions and repeat your practice on a later day.'],nl:['Kies een lichaamsstelsel of studieregio.','Bekijk de structuren in de atlas.','Open Quiz of Flashcards in het studiemenu.','Herhaal gemiste vragen en oefen opnieuw op een latere dag.']},
    kw:{
      en:['anatomy quiz','free anatomy quiz online','anatomy flashcards','anatomy practice questions','spaced repetition anatomy','learn anatomy names','Latin anatomy quiz','anatomy exam preparation','medical student anatomy','identify structures quiz'],
      nl:['anatomie quiz','gratis anatomie quiz online','anatomie flashcards','anatomie oefenvragen','spaced repetition anatomie','anatomische namen leren','Latijnse anatomie quiz','anatomie examen voorbereiden','anatomie geneeskunde student','structuren herkennen quiz']
    },
    examples:[]
  },
  {
    id:'sections', en:'learn/anatomy-sections/', nl:'nl/anatomie/doorsneden/', title:{en:'Interactive anatomical sections in 3D',nl:'Interactieve anatomische doorsneden in 3D'},
    desc:{en:'Explore axial, sagittal and coronal anatomy using an interactive 3D clipping plane. Study spatial relationships from different views.',nl:'Verken axiale, sagittale en frontale anatomie met een interactief 3D-snedevlak. Bestudeer ruimtelijke relaties vanuit verschillende aanzichten.'},
    intro:{en:'An anatomical section helps you view structures inside the body from a different orientation. Anatavio offers an adjustable geometric clipping plane and separate study imagery where available. The clipping plane creates an open model cut, not a medical scan.',nl:'Een anatomische doorsnede helpt je structuren in het lichaam vanuit een andere richting te bekijken. Anatavio biedt een verstelbaar geometrisch snedevlak en afzonderlijk studiemateriaal waar beschikbaar. Het snedevlak toont een open modelsnede, geen medische scan.'},
    steps:{en:['Open the 3D viewer and enable the desired systems.','Choose an axial, sagittal or coronal section.','Move the section position and reverse the visible side as needed.','Reset the section before continuing with a new study view.'],nl:['Open de 3D-viewer en schakel de gewenste lagen in.','Kies een axiale, sagittale of frontale doorsnede.','Verplaats de snede en keer zo nodig de zichtbare zijde om.','Herstel de doorsnede voordat je verdergaat met een nieuw studieaanzicht.']},
    kw:{
      en:['anatomical sections','axial sagittal coronal planes','cross section anatomy','anatomy cut planes','anatomical planes','transverse plane anatomy','sectional anatomy 3D'],
      nl:['anatomische doorsneden','axiaal sagittaal coronaal vlak','dwarsdoorsnede anatomie','anatomische vlakken','transversaal vlak anatomie','doorsnedeanatomie 3D']
    },
    examples:[]
  }
];

function canonicalAddress(raw) {
  const url = new URL(raw || DEFAULT_CANONICAL);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw new Error('Invalid SITE_CANONICAL');
  return url.href.endsWith('/') ? url.href : url.href + '/';
}

function structureLinks(root, topic, lang, canonical, catalog) {
  const result = [];
  for (const [layer, name, en, nl] of topic.examples) {
    let list = [];
    try { list = JSON.parse(fs.readFileSync(path.join(root,'data',layer+'.json'),'utf8')).structures ?? []; } catch {}
    const normalize = s => String(s).toLowerCase().replace(/\b(dexter|dextra|sinister|sinistra|dextrum|sinistrum)\b/g,'').replace(/[^a-z0-9]+/g,' ').trim();
    const found = list.find(s => normalize(s.latin) === normalize(name)) ?? list.find(s => [s.latin,...(s.dutchSynonyms ?? [])].some(v=>normalize(v)===normalize(name)));
    const u = new URL(canonical);
    if (found) u.searchParams.set('structure',found.id);
    u.searchParams.set('q',name);
    const guide = catalog.findLink(found?.id, en, lang);
    result.push('<li><a href="'+escape(guide ?? u.href)+'">'+escape(lang==='nl'?nl:en)+'</a> <span lang="la">'+escape(name)+'</span></li>');
  }
  return result.length ? '<h2>'+(lang==='nl'?'Open een structuur in 3D':'Open a structure in 3D')+'</h2><ul class="structure-links">'+result.join('')+'</ul>' : '';
}

const CSS = "html{color-scheme:light;--scene:#f0f1f3;--bg:#fafafb;--text:#171918;--muted:#5c625f;--accent:#0a5f67;--on-accent:#fff;--line:rgba(17,20,18,.12);font:16px/1.6 Inter,system-ui,sans-serif;background:var(--scene);color:var(--text)}body{max-width:980px;margin:auto;padding:20px clamp(18px,4vw,48px) 48px}header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;border-bottom:1px solid var(--line);padding-bottom:16px}header img{width:30px;height:30px;vertical-align:middle;border-radius:6px}header a:first-child{color:var(--text);font-size:20px;text-decoration:none;letter-spacing:-.03em}a{color:var(--accent);text-underline-offset:3px}a:focus-visible{outline:2px solid var(--accent);outline-offset:3px}main{max-width:820px;margin:28px 0}h1{font-size:clamp(2rem,4vw,3rem);line-height:1.13;letter-spacing:-.035em;font-weight:650}h2{font-size:1.4rem;margin-top:30px;letter-spacing:-.015em}p,li{max-width:76ch}.cta{display:inline-flex;align-items:center;min-height:44px;background:var(--accent);color:var(--on-accent);padding:10px 16px;font-weight:650;text-decoration:none;border-radius:8px}.structure-links{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:8px;list-style:none;padding:0}.structure-links li{border:1px solid var(--line);background:var(--bg);padding:12px;border-radius:10px}.structure-links a{font-weight:600;display:inline-block;min-height:28px}.structure-links span{display:block;font-size:.85rem;opacity:.8}nav ul{display:flex;flex-wrap:wrap;list-style:none;gap:10px 18px;padding:0}footer{border-top:1px solid var(--line);padding-top:18px;font-size:.9rem;color:var(--muted)}@media(prefers-color-scheme:dark){html{color-scheme:dark;--scene:#0b0b0c;--bg:#151517;--text:#f3f4f2;--muted:#a3aaa6;--accent:#5fd6dd;--on-accent:#101a1b;--line:rgba(255,255,255,.1)}}";

export function prepareSeo(root, rawCanonical = process.env.SITE_CANONICAL) {
  const canonical = canonicalAddress(rawCanonical);
  const href = rel => new URL(rel,canonical).href;
  const landing = process.env.VESALIO_LANDING === '1' || fs.existsSync(path.join(root,'app','index.html'));
  const viewer = landing ? href('app/') : canonical;
  const assets=path.join(root,'assets');
  const font=fs.existsSync(assets)?fs.readdirSync(assets).find(n=>/^inter-latin-wght-normal-[A-Za-z0-9_-]+\.woff2$/.test(n)):undefined;
  const guideCss=(font?'@font-face{font-family:Inter;src:url("'+href('assets/'+font)+'") format("woff2");font-weight:100 900;font-display:swap;}':'')+CSS;
  const nav = lang => topics.map(t=>'<li><a href="'+href(t[lang])+'">'+escape(t.title[lang])+'</a></li>').join('');
  const disclaimer = {en:'Educational use only. Models and associated anatomy data may be simplified or incomplete; use your course materials for assessment and never use this atlas for diagnosis.',nl:'Alleen voor onderwijs. Modellen en anatomische gegevens kunnen vereenvoudigd of onvolledig zijn; gebruik je cursus voor toetsing en gebruik deze atlas nooit voor diagnose.'};
  const pageMeta = (title,desc,url,lang,kw) => '<title>'+escape(title)+'</title>\n<meta name="description" content="'+escape(desc)+'">\n'+(kw&&kw.length?'<meta name="keywords" content="'+escape(kw.join(', '))+'">\n':'')+'<link rel="canonical" href="'+escape(url)+'">\n<meta name="robots" content="index, follow, max-image-preview:large">\n<meta property="og:type" content="website">\n<meta property="og:title" content="'+escape(title)+'">\n<meta property="og:description" content="'+escape(desc)+'">\n<meta property="og:url" content="'+escape(url)+'">\n<meta property="og:site_name" content="Anatavio">\n<meta property="og:locale" content="'+(lang==='nl'?'nl_BE':'en_US')+'">\n<meta property="og:image" content="'+href('icon-512.png')+'">\n<meta name="twitter:card" content="summary">\n<meta name="twitter:title" content="'+escape(title)+'">\n<meta name="twitter:description" content="'+escape(desc)+'">';
  const catalog = prepareStructureSeo(root, {canonical, viewer, href, escape, json, pageMeta, css:guideCss, disclaimer});
  for (const topic of topics) for (const lang of ['en','nl']) {
    const isNl = lang==='nl', url=href(topic[lang]), title=topic.title[lang]+' | '+BRAND, desc=topic.desc[lang];
    const kw = (topic.kw && topic.kw[lang]) || [];
    const alternate = '<link rel="alternate" hreflang="en" href="'+href(topic.en)+'"><link rel="alternate" hreflang="nl" href="'+href(topic.nl)+'"><link rel="alternate" hreflang="x-default" href="'+href(topic.en)+'">';
    const schema = {'@context':'https://schema.org','@type':'WebPage',name:topic.title[lang],description:desc,url,inLanguage:lang,keywords:kw.join(', '),isAccessibleForFree:true,learningResourceType:'Interactive resource',audience:{'@type':'EducationalAudience',educationalRole:'student'},isPartOf:{'@type':'WebSite',name:BRAND,url:canonical}};
    const crumbs = {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:BRAND,item:canonical},{'@type':'ListItem',position:2,name:topic.title[lang],item:url}]};
    const related = kw.length ? '<h2>'+(isNl?'Ook gezocht als':'Related terms')+'</h2><p>'+kw.map(escape).join(' · ')+'</p>' : '';
    const page = '<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+pageMeta(title,desc,url,lang,kw)+alternate+'<link rel="icon" href="'+href('favicon.svg')+'" type="image/svg+xml"><style>'+guideCss+'</style><script type="application/ld+json">'+json(schema)+'</script><script type="application/ld+json">'+json(crumbs)+'</script></head><body><header><a href="'+canonical+'"><img src="'+href('favicon.svg')+'" alt=""> <strong>Anatavio</strong></a><a href="'+href(topic[isNl?'en':'nl'])+'" lang="'+(isNl?'en':'nl')+'">'+(isNl?'English':'Nederlands')+'</a></header><main><h1>'+escape(topic.title[lang])+'</h1><p>'+escape(topic.intro[lang])+'</p><p><a class="cta" href="'+viewer+'">'+(isNl?'Open gratis 3D-atlas':'Open free 3D atlas')+'</a></p><h2>'+(isNl?'Zo gebruik je Anatavio':'How to study with Anatavio')+'</h2><ol>'+topic.steps[lang].map(x=>'<li>'+escape(x)+'</li>').join('')+'</ol>'+structureLinks(root,topic,lang,viewer,catalog)+related+'<p><a href="'+catalog.indexUrl(lang)+'">'+(isNl?'Alle individuele anatomiepagina’s':'Browse individual anatomy structures')+'</a></p><h2>'+(isNl?'Meer anatomie bestuderen':'Explore more anatomy')+'</h2><nav aria-label="'+(isNl?'Studieonderwerpen':'Study topics')+'"><ul>'+nav(lang)+'</ul></nav><h2>'+(isNl?'Anatomie per lichaamsregio':'Anatomy by body region')+'</h2>'+catalog.links(lang)+'</main><footer><p>'+escape(disclaimer[lang])+'</p><p>'+(isNl?'Gebouwd met anatomische datasets waaronder Z-Anatomy en BodyParts3D. Zie de credits en licenties in de atlas.':'Built with anatomy datasets including Z-Anatomy and BodyParts3D. See credits and licenses in the atlas.')+'</p><a href="'+canonical+'">Anatavio 3D</a></footer></body></html>';
    const dir=path.join(root,topic[lang]);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'index.html'),page);
  }
  const mainDesc='Explore 3D anatomy for free with Anatavio, an interactive human anatomy atlas online. Study bones, muscles, nerves, organs and joints with individual anatomy guides, quizzes and flashcards in English and Dutch.';
  const entryFile = fs.existsSync(path.join(root,'app','index.html')) ? path.join(root,'app','index.html') : path.join(root,'index.html');
  let html=fs.readFileSync(entryFile,'utf8').replace(/\s*<!-- vesalio-seo:start -->[\s\S]*?<!-- vesalio-seo:end -->/g,'').replace(/<title>[^<]*<\/title>/,'');
  const schema={'@context':'https://schema.org','@type':'WebApplication',name:BRAND,url:canonical,description:mainDesc,keywords:[...HOME_KW.en,...HOME_KW.nl].join(', '),applicationCategory:'EducationalApplication',operatingSystem:'Web browser',isAccessibleForFree:true,offers:{'@type':'Offer',price:0,priceCurrency:'EUR'},inLanguage:['en','nl']};
  html=html.replace('</head>','<!-- vesalio-seo:start -->\n'+pageMeta('3D Anatomy – Free Interactive Human Anatomy Atlas | Anatavio',mainDesc,canonical,'en',[...HOME_KW.en,...HOME_KW.nl])+'\n<script type="application/ld+json">'+json(schema)+'</script>\n<!-- vesalio-seo:end -->\n</head>');
  html=html.replace(/<html lang="nl"/, '<html lang="en"');
  html=html.replace(/<div id="root">[\s\S]*?<\/div>/,'<div id="root"><main style="max-width:760px;margin:48px auto;padding:24px;font:16px/1.6 system-ui,sans-serif;color:inherit"><h1>3D Anatomy – Free Interactive Human Anatomy Atlas</h1><p>'+escape(mainDesc)+'</p><p>Loading interactive anatomy…</p><nav aria-label="Anatomy study guides"><p><a href="'+href('learn/')+'">English anatomy study guide</a> · <a href="'+href('nl/anatomie/')+'">Nederlandse anatomiegids</a></p><p><a href="'+catalog.indexUrl('en')+'">Browse individual 3D anatomy structures</a> · <a href="'+catalog.indexUrl('nl')+'">Individuele anatomiestructuren</a></p><ul>'+nav('en')+'</ul></nav><noscript><p>JavaScript and WebGL are needed for the 3D viewer. The study guides work without JavaScript.</p></noscript></main></div>');
  if (!html.includes('data-vesalio-app')) fs.writeFileSync(entryFile,html);
  const urls=[...new Set([canonical,...(landing?[href('nl/')]:[]),...topics.flatMap(t=>[href(t.en),href(t.nl)]),...catalog.urls])];
  // The deployment date does not describe when each page's content changed.
  const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>'<url><loc>'+escape(u)+'</loc></url>').join('\n')+'\n</urlset>\n';
  const sitemapFiles = ['sitemap.xml'];
  for (const name of sitemapFiles) fs.writeFileSync(path.join(root,name),sitemap,'utf8');
  fs.writeFileSync(path.join(root,'robots.txt'),'User-agent: *\nAllow: /\n'+sitemapFiles.map(name=>'Sitemap: '+href(name)).join('\n')+'\n');
  console.log('SEO: generated '+urls.length+' canonical URLs for '+canonical+' in '+sitemapFiles.join(' and '));
}
